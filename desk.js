import * as T from 'three';

// Keep the same 40 × 54 cm playable surface and local y=0 in both views.
export function schoolDesk() {
  const group = new T.Group();
  const wood = new T.MeshStandardMaterial({color:0xe0b37d});
  const frame = new T.MeshStandardMaterial({color:0x365659, roughness:.55});
  const tray = new T.MeshStandardMaterial({color:0x81918c});
  const foot = new T.MeshStandardMaterial({color:0x202322});
  function beam(w,h,d,x,y,z,material) {
    const part = new T.Mesh(new T.BoxGeometry(w,h,d),material);
    part.position.set(x,y,z);
    group.add(part);
  }
  const texture=document.createElement('canvas');
  texture.width=800;texture.height=1080;
  const ctx=texture.getContext('2d');
  const boards=['#d6a670','#d9ad77','#dcaf79','#d9a973','#d8a976'];
  for(let i=0;i<boards.length;i++) {
    const top=i*216;
    ctx.fillStyle=boards[i];ctx.fillRect(0,top,800,216);
    ctx.fillStyle='#976e4280';ctx.fillRect(0,top,800,2);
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
  // An inset stationery channel, painted flush so it doesn't obstruct a flick.
  ctx.fillStyle='#90613b';ctx.fillRect(104,25,592,18);
  ctx.fillStyle='#ffd798';ctx.fillRect(104,42,592,3);
  const grain=new T.CanvasTexture(texture);grain.colorSpace=T.SRGBColorSpace;
  const surface=new T.Mesh(new T.PlaneGeometry(.4,.54),new T.MeshStandardMaterial({map:grain}));
  surface.rotation.x=-Math.PI/2;group.add(surface);
  beam(.4,.021,.54,0,-.011,0,wood);
  for(const sign of [-1,1]) {
    const x=sign*.172;
    const path=new T.CurvePath();
    const v=(y,z)=>new T.Vector3(x,y,z);
    path.add(new T.LineCurve3(v(-.59,-.222),v(-.066,-.222)));
    path.add(new T.QuadraticBezierCurve3(v(-.066,-.222),v(-.03,-.222),v(-.03,-.185)));
    path.add(new T.LineCurve3(v(-.03,-.185),v(-.03,.185)));
    path.add(new T.QuadraticBezierCurve3(v(-.03,.185),v(-.03,.222),v(-.066,.222)));
    path.add(new T.LineCurve3(v(-.066,.222),v(-.59,.222)));
    group.add(new T.Mesh(new T.TubeGeometry(path,60,.011,10),frame));
    for(const z of [-.222,.222])beam(.024,.024,.024,x,-.588,z,foot);
    beam(.006,.07,.37,x*.9,-.056,0,tray);
  }
  beam(.316,.006,.37,0,-.09,0,tray);
  beam(.315,.014,.005,0,-.084,.184,tray);
  beam(.315,.07,.006,0,-.056,-.182,tray);
  beam(.155,.018,.21,-.048,-.078,.074,new T.MeshStandardMaterial({color:0x6d4162}));
  beam(.35,.018,.018,0,-.41,-.222,frame);
  return group;
}
