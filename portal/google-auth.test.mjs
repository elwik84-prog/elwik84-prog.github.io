import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createPortal } from './server.mjs';
import { fakeGoogle, testConfig, testLogin } from './test-google.mjs';

test('Google owner access verifies identity, nonce and state', async () => {
  const dir=await mkdtemp(path.join(tmpdir(),'piano-google-'));
  const google=fakeGoogle(), origin='https://preview.example';
  const portal=await createPortal({databasePath:path.join(dir,'test.sqlite'), origin,
    googleConfig:{...testConfig, owners:[...testConfig.owners,{email:'second@example.com',name:'Second Owner'}]},googleClient:google});
  await new Promise(r=>portal.server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+portal.server.address().port;
  const post=(action,cookie='')=>fetch(base+'/portal/api/'+action,{method:'POST',
    headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:'{}'});
  try {
    assert.equal((await testLogin(base,google,{email:'other@example.com'})).location,'/portal/owner?auth=denied');
    assert.equal((await testLogin(base,google,{email_verified:false})).location,'/portal/owner?auth=denied');
    assert.equal((await testLogin(base,google,{nonce:'wrong'})).location,'/portal/owner?auth=denied');
    const first=await testLogin(base,google);
    assert.equal((await (await post('whoami',first.session)).json()).email,'owner@example.com');
    assert.equal((await testLogin(base,google,{sub:'different-subject'})).location,'/portal/owner?auth=denied');
    const second=await testLogin(base,google,{sub:'subject-2',email:'second@example.com'});
    assert.equal((await (await post('whoami',second.session)).json()).name,'Second Owner');
    const start=await fetch(base+'/auth/google',{redirect:'manual'});
    const url=new URL(start.headers.get('location')), cookie=start.headers.getSetCookie()[0].split(';')[0];
    const bad=await fetch(base+'/auth/google/callback?state=wrong&code=anything',{redirect:'manual',headers:{Cookie:cookie}});
    assert.equal(bad.headers.get('location'),'/portal/owner?auth=failed');
    const cancel=await fetch(base+'/auth/google/callback?'+new URLSearchParams({state:url.searchParams.get('state'),error:'access_denied'}),
      {redirect:'manual',headers:{Cookie:cookie}});
    assert.equal(cancel.headers.get('location'),'/portal/owner?auth=cancelled');
    await post('logout',first.session);
    assert.equal((await post('whoami',first.session)).status,401);
    assert.equal((await post('whoami',second.session)).status,200);
  } finally {
    await new Promise(r=>portal.server.close(r)); portal.close(); await rm(dir,{recursive:true,force:true});
  }
});
