// Vite expands this during production builds; Node-based tests have no glob helper.
const assets = import.meta.glob
  ? import.meta.glob('../assets/music/*.ogg', { eager: true, query: '?url', import: 'default' })
  : {};

export const MUSIC_TRACKS = Object.fromEntries(Object.entries(assets).map(([path, url]) => {
  const fileName = path.split('/').pop().replace(/\.ogg$/i, '');
  return [fileName, url];
}));
