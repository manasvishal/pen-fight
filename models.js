import * as T from 'three';
import {profiles} from './pens.js';

// Build each model in millimetres. The game places the group by its midpoint.
export function makePen(profile, player) {
  const pen = new T.Group();
  pen.scale.setScalar(.001);
  const ink = player === 0 ? 0x1051ac : 0xbe301e;
  const metal = 0xc5ced2, body = profile.color;
  function part(geometry, color, x, y = 0, z = 0) {
    const finish = color === metal ? { metalness:.34, roughness:.3 } : {};
    const piece = new T.Mesh(geometry,new T.MeshStandardMaterial({ color, ...finish }));
    piece.position.set(x,y,z);
    pen.add(piece);
    return piece;
  }
  function tube(left, right, radius, color, end = radius) {
    part(new T.CylinderGeometry(end,radius,right-left,16),color,(left+right)/2).rotation.z=-Math.PI/2;
  }
  function clip(start, length, height, color) {
    part(new T.BoxGeometry(length,1.5,3.4),color,start+length/2,height);
    part(new T.BoxGeometry(4,3,3.4),color,start+2,height-1);
  }
  const model=profile.open ?? profile;
  const closed=!!profile.open;
  function cap(length,radius,color,clipColor) {
    const left=closed ? 70-length : -70;
    if(closed) tube(-70,-70+length,4.7,body);
    tube(left,left+length,radius,color);
    clip(left+2,length-4,radius+.8,clipColor);
  }
  switch (model) {
    case profiles[0]:
      cap(32,5.5,ink,ink);
      tube(-38,closed?38:51,4.8,body);
      if(!closed){
        tube(51,66,4.8,ink,1.3);
        tube(66,70,1.3,metal,.35);
      }
      for(const start of [-33,-29])tube(start,start+1,4.94,ink);
      break;
    case profiles[1]:
      cap(27,closed?6.4:5.8,ink,metal);
      tube(-43,20,5,body);
      tube(20,closed?43:56,6,0x172e31);
      for(let x=22;x<(closed?42:56);x+=4)tube(x,x+1.6,6.15,body);
      if(!closed){
        tube(56,68,5.4,metal,1);
        tube(68,70,1,ink,.4);
      }
      break;
    case profiles[2]:
      tube(-70,-63,3.3,metal);
      tube(-63,8,4.6,body,5.2);
      clip(-59,41,6.3,0x867756);
      tube(8,55,5.2,ink,3.7);
      tube(55,closed?70:68,3.7,metal,1);
      if(!closed)tube(68,70,1,0x273136,.5);
      break;
    case profiles[3]:
      cap(42,5.7,body,metal);
      tube(-28,-24,5.7,ink);
      tube(-24,19,5.1,body);
      tube(19,closed?28:34,5.1,0x8eb9c2);
      part(new T.BoxGeometry(closed?8:14,1.5,3),ink,closed?23.5:26.5,4.7);
      if(!closed){
        tube(34,58,5,body,4);
        tube(58,65,4,metal,1);
        tube(65,70,.7,ink);
      }
      break;
    case profiles[4]:
      cap(36,6.3,body,metal);
      tube(-34,-30,6.1,ink);
      tube(-30,17,5.8,body);
      tube(17,closed?34:49,5.9,0x202428);
      for(let x=20;x<(closed?34:49);x+=5)tube(x,x+2,6.05,body);
      if(!closed){
        tube(49,53,5.8,ink);
        tube(53,67,5.7,metal,1.3);
        tube(67,70,1.3,ink,.4);
      }
      break;
    case profiles[5]:
      cap(29,5.3,ink,body);
      tube(-41,closed?41:52,4.8,body);
      part(new T.BoxGeometry(closed?78:88,1,2.4),ink,closed?0:5,4.4);
      if(!closed){
        tube(52,56,5,ink);
        tube(56,68,4.8,metal,.9);
        tube(68,70,.9,ink,.4);
      }
      break;
  }
  return pen;
}
