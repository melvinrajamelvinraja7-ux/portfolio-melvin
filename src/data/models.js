// The supplied Blender source files are preserved and linked in the interface.
// Blender .blend files are authoring files rather than browser-renderable models;
// exporting them as GLB in Blender is required before realtime 3D rendering.
export const suppliedModels = [
  { name: 'Dodge', url: new URL('../../3d design element/dodge.blend', import.meta.url).href },
  { name: 'Table', url: new URL('../../3d design element/table.blend', import.meta.url).href },
  { name: 'Tin', url: new URL('../../3d design element/tin.blend', import.meta.url).href },
  { name: 'Toy car', url: new URL('../../3d design element/toy car .blend', import.meta.url).href },
];
