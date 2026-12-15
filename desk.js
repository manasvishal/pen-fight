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
  ctx.fillStyle='#daac75';
  ctx.fillRect(0,0,texture.width,texture.height);
  for(let row=0;row<300;row++) {
    const y=row*3.6;
    ctx.strokeStyle=row%3?'#71381618':'#ffdfa734';
    ctx.lineWidth=1+row%2;
    ctx.beginPath();
    for(let x=0;x<=800;x+=10)ctx.lineTo(x,y+5*Math.sin(x/92+row*.12)+2*Math.sin(x/31+row*.024));
    ctx.stroke();
  }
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
