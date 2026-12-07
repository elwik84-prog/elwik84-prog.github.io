// Stand-in for @inertiajs/react: this site has no server, so there are no page props.
export const usePage = () => ({ props: {}, url: '/' });
export const router = { on: () => () => {} };
