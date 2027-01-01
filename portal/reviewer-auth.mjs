import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';

const random = () => randomBytes(40).toString('base64url');
const hash = s => createHash('sha256').update(s).digest('base64url');
const equal = (a,b) => typeof a === 'string' && typeof b === 'string' &&
  timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
const cookie = (req,name) => (req.headers.cookie || '').split(';').map(x=>x.trim())
  .find(x=>x.startsWith(name+'='))?.slice(name.length+1);
const redirect = (res,location,cookies=[]) => {
  res.writeHead(303, {Location:location,'Cache-Control':'no-store','Referrer-Policy':'no-referrer',
    ...(cookies.length ? {'Set-Cookie':cookies} : {})});
  res.end();
};

export function createReviewerAuth({origin, googleConfig, providers = {}, fetcher = fetch}) {
  const secure = new URL(origin).protocol === 'https:' ? '; Secure' : '';
  const flows = new Map(), sessions = new Map();
  const configs = {google:googleConfig, microsoft:providers.microsoft, facebook:providers.facebook, x:providers.x};
  const enabled = name => Boolean(configs[name]?.clientId && configs[name]?.clientSecret &&
    (name !== 'facebook' || /^v\d+\.\d+$/.test(configs[name].graphVersion || '')));
  const flowCookie = (v,age) => 'review_flow='+v+'; HttpOnly; SameSite=Lax; Path=/auth; Max-Age='+age+secure;
  const sessionCookie = (v,age) => 'review_session='+v+'; HttpOnly; SameSite=Strict; Path=/portal; Max-Age='+age+secure;
  const prune = () => {
    for (const map of [flows,sessions]) for (const [k,v] of map) if (v.expires <= Date.now()) map.delete(k);
  };
  const session = req => {
    const sid=cookie(req,'review_session'), s=sid && sessions.get(hash(sid));
    return s && s.expires>Date.now() ? {provider:s.provider,subject:s.subject} : null;
  };
  const logout = req => {
    const sid=cookie(req,'review_session'); if (sid) sessions.delete(hash(sid));
    return sessionCookie('',0);
  };
  const json = async (url,options={}) => {
    const r=await fetcher(url,{...options,signal:AbortSignal.timeout(12000)});
    if (!r.ok) throw new Error('Provider request failed');
    return r.json();
  };
  const handle = async (req,res,route) => {
    // Share the registered Google callback only for a matching reviewer flow.
    if (route==='/auth/google/callback') {
      const id=cookie(req,'review_flow'), flow=id && flows.get(hash(id));
      const state=new URL(req.url,origin).searchParams.get('state');
      if (!flow || flow.name!=='google' || !equal(state,flow.state)) return false;
    }
    const match=route==='/auth/google/callback' ? [route,'google','/callback'] :
      /^\/auth\/reviewer\/(google|microsoft|facebook|x)(\/callback)?$/.exec(route);
    if (!match) return false;
    if (req.method!=='GET') {res.writeHead(405);res.end();return true;}
    const [,name,callbackPath]=match, config=configs[name];
    const fail = () => redirect(res,'/portal/review?auth=failed',[flowCookie('',0)]);
    if (!enabled(name)) {fail();return true;}
    prune();
    const callback=origin+(name==='google'?'/auth/google/callback':'/auth/reviewer/'+name+'/callback');
    const facebookBase='https://graph.facebook.com/'+(config.graphVersion || '');
    if (!callbackPath) {
      if (flows.size>=1000) {fail();return true;}
      const id=random(),state=random(),nonce=random(),verifier=random();
      flows.set(hash(id),{name,state,nonce,verifier,expires:Date.now()+600000});
      const endpoints={
        google:'https://accounts.google.com/o/oauth2/v2/auth',
        microsoft:'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
        facebook:'https://www.facebook.com/'+(config.graphVersion || '')+'/dialog/oauth',
        x:'https://x.com/i/oauth2/authorize'
      };
      const u=new URL(endpoints[name]);
      const scopes={google:'openid email profile',microsoft:'openid profile User.Read',facebook:'public_profile',x:'tweet.read users.read'};
      for (const [k,v] of Object.entries({client_id:config.clientId,redirect_uri:callback,response_type:'code',state,scope:scopes[name]}))
        u.searchParams.set(k,v);
      if (name!=='facebook') {
        u.searchParams.set('code_challenge',hash(verifier));u.searchParams.set('code_challenge_method','S256');
      }
      if (name==='google') u.searchParams.set('nonce',nonce);
      redirect(res,u.toString(),[flowCookie(id,600)]);return true;
    }
    const params=new URL(req.url,origin).searchParams, id=cookie(req,'review_flow'), key=id && hash(id);
    const flow=key && flows.get(key);
    if (!flow || flow.name!==name || !equal(params.get('state'),flow.state)) {fail();return true;}
    flows.delete(key);
    if (params.has('error') || !params.get('code')) {fail();return true;}
    try {
      let subject;
      if (name==='google') {
        const client=new OAuth2Client(config.clientId,config.clientSecret,callback);
        const {tokens}=await client.getToken({code:params.get('code'),codeVerifier:flow.verifier,redirect_uri:callback});
        const ticket=await client.verifyIdToken({idToken:tokens.id_token,audience:config.clientId});
        const payload=ticket.getPayload();
        if (!payload?.sub || !equal(payload.nonce,flow.nonce)) throw new Error('Invalid identity');
        subject=payload.sub;
      } else {
        const endpoints={
          microsoft:'https://login.microsoftonline.com/common/oauth2/v2.0/token',
          facebook:facebookBase+'/oauth/access_token',
          x:'https://api.x.com/2/oauth2/token'
        };
        const body=new URLSearchParams({grant_type:'authorization_code',code:params.get('code'),redirect_uri:callback});
        const headers={'Content-Type':'application/x-www-form-urlencoded'};
        if (name!=='facebook') body.set('code_verifier',flow.verifier);
        if (name==='x') headers.Authorization='Basic '+Buffer.from(config.clientId+':'+config.clientSecret).toString('base64');
        else {body.set('client_id',config.clientId);body.set('client_secret',config.clientSecret);}
        const token=await json(endpoints[name],{method:'POST',headers,body});
        if (!token.access_token) throw new Error('Missing token');
        const bearer={Authorization:'Bearer '+token.access_token};
        if (name==='microsoft') subject=(await json('https://graph.microsoft.com/v1.0/me?$select=id',{headers:bearer})).id;
        if (name==='x') subject=(await json('https://api.x.com/2/users/me',{headers:bearer})).data?.id;
        if (name==='facebook') {
          const debug=await json(facebookBase+'/debug_token?'+new URLSearchParams({input_token:token.access_token}),
            {headers:{Authorization:'Bearer '+config.clientId+'|'+config.clientSecret}});
          if (!debug.data?.is_valid || String(debug.data.app_id)!==String(config.clientId)) throw new Error('Invalid app token');
          const me=await json(facebookBase+'/me?fields=id',{headers:bearer});
          if (String(me.id)!==String(debug.data.user_id)) throw new Error('Invalid user');
          subject=me.id;
        }
      }
      if (typeof subject!=='string' || !subject) throw new Error('Missing subject');
      const old=cookie(req,'review_session'); if (old) sessions.delete(hash(old));
      const sid=random(); sessions.set(hash(sid),{provider:name,subject,expires:Date.now()+3600000});
      redirect(res,'/portal/review',[flowCookie('',0),sessionCookie(sid,3600)]);
    } catch {fail();}
    return true;
  };
  return {handle,session,logout,enabledProviders:()=>Object.keys(configs).filter(enabled)};
}
