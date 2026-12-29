// Deliberately unsafe: only here to see that CodeQL reports it. Never merge.
const fromUrl = new URLSearchParams(window.location.search).get('x') ?? '';
document.body.innerHTML = fromUrl;
