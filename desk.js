import * as T from 'three';

// Keep the same 40 × 54 cm playable surface and local y=0 in both views.
export function schoolDesk() {
  const group = new T.Group();
  const wood = new T.MeshStandardMaterial({color:0x90502d});
  const frame = new T.MeshStandardMaterial({color:0x234741, roughness:.55});
  const foot = new T.MeshStandardMaterial({color:0x202322});
  function beam(w,h,d,x,y,z,material) {
    const part = new T.Mesh(new T.BoxGeometry(w,h,d),material);
    part.position.set(x,y,z);
    group.add(part);
  }
  const texture=document.createElement('canvas');
  texture.width=800;texture.height=1080;
  const ctx=texture.getContext('2d');
  const boards=['#c68b52','#d49b61','#c99054','#d59b60','#c78c54'];
  for(let i=0;i<boards.length;i++) {
    const top=i*216;
    ctx.fillStyle=boards[i];ctx.fillRect(0,top,800,216);
    ctx.fillStyle='#6d3b24';ctx.fillRect(0,top,800,3);
    for(let row=0;row<60;row++) {
      const y=top+row*3.6;
      ctx.strokeStyle=row%3?'#71381628':'#ffdfa742';ctx.lineWidth=1+row%2;
      ctx.beginPath();ctx.moveTo(0,y);
      for(let x=0;x<=800;x+=10)ctx.lineTo(x,y+5*Math.sin(x/92+i+row*.12)+2*Math.sin(x/31+i));
      ctx.stroke();
    }
    for(const x of [24,776]){
      ctx.fillStyle='#604731';ctx.beginPath();ctx.arc(x,top+108,6,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#cbab83';ctx.fillRect(x-4,top+107,8,2);
    }
  }
  const grain=new T.CanvasTexture(texture);grain.colorSpace=T.SRGBColorSpace;
  const surface=new T.Mesh(new T.PlaneGeometry(.4,.54),new T.MeshStandardMaterial({map:grain}));
  surface.rotation.x=-Math.PI/2;group.add(surface);
  beam(.4,.023,.54,0,-.012,0,wood);
  for(const sign of [-1,1]) {
    const x=sign*.172;
    for(const z of [-.222,.222]){
      beam(.021,.555,.021,x,-.3,z,frame);
      beam(.024,.024,.024,x,-.588,z,foot);
    }
    beam(.021,.03,.48,x,-.41,0,frame);
    beam(.018,.08,.44,x,-.065,0,wood);
    beam(.362,.021,.018,0,-.11,sign*.222,frame);
  }
  beam(.34,.012,.435,0,-.105,0,wood);
  beam(.35,.024,.021,0,-.41,-.222,frame);
  return group;
}
