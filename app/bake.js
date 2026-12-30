// Joins the still parts of a group into one mesh per material, so the graphics card gets far fewer draw calls.
import * as T from './lib/three.module.js';
export function bake(g) {
  const sets = new Map();
  for (const o of [...g.children]) {
    if (!o.isMesh || o.isInstancedMesh || o.children.length || !o.visible) continue;
    const k = `${o.material.uuid}${o.castShadow}${o.receiveShadow}`; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(o);
  }
  for (const list of sets.values()) {
    const parts = list.map(o => { o.updateMatrix(); const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); return q.applyMatrix4(o.matrix); }), geo = new T.BufferGeometry();
    for (const [n, w] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(parts.reduce((s, q) => s + q.attributes.position.count * w, 0)); let i = 0; for (const q of parts) { if (q.attributes[n]) a.set(q.attributes[n].array, i); i += q.attributes.position.count * w; } geo.setAttribute(n, new T.BufferAttribute(a, w)); }
    const m = new T.Mesh(geo, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.layers.mask = list[0].layers.mask;
    for (const o of list) { g.remove(o); o.geometry.dispose(); } for (const q of parts) q.dispose(); g.add(m);
  }
}
