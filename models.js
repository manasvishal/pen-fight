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
  switch (profile) {
    case profiles[0]:
      tube(-70,-38,5.5,ink);
      tube(-38,51,4.8,body);
      tube(51,66,4.8,ink,1.3);
      tube(66,70,1.3,metal,.35);
      clip(-67,32,6.3,ink);
      for(const start of [-33,-29])tube(start,start+1,4.94,ink);
      break;
    case profiles[1]:
      tube(-70,-43,5.8,ink);
      tube(-43,20,5,body);
      clip(-66,28,6.6,metal);
      tube(20,56,6,0x172e31);
      for(let x=22;x<56;x+=4)tube(x,x+1.6,6.15,body);
      tube(56,68,5.4,metal,1);
      tube(68,70,1,ink,.4);
      break;
    case profiles[2]:
      tube(-70,-63,3.3,metal);
      tube(-63,8,4.6,body,5.2);
      clip(-59,41,6.3,0x867756);
      tube(8,55,5.2,ink,3.7);
      tube(55,68,3.7,metal,1);
      tube(68,70,1,0x273136,.5);
      break;
    case profiles[3]:
      tube(-70,-28,5.7,body);
      clip(-67,34,6.5,metal);
      tube(-28,-24,5.7,ink);
      tube(-24,19,5.1,body);
      tube(19,34,5.1,0x8eb9c2);
      part(new T.BoxGeometry(14,1.5,3),ink,26.5,4.7);
      tube(34,58,5,body,4);
      tube(58,65,4,metal,1);
      tube(65,70,.7,ink);
      break;
    case profiles[4]:
      tube(-70,-34,5.4,body,6.1);
      tube(-34,-30,6.1,ink);
      tube(-30,17,5.8,body);
      tube(17,49,5.9,0x202428);
      for(let x=20;x<49;x+=5)tube(x,x+2,6.05,body);
      tube(49,53,5.8,ink);
      tube(53,67,5.7,metal,1.3);
      tube(67,70,1.3,ink,.4);
      clip(-67,38,6.7,metal);
      break;
    case profiles[5]:
      tube(-70,-41,5.3,ink);
      clip(-67,33,6.1,body);
      tube(-41,52,4.8,body);
      part(new T.BoxGeometry(88,1,2.4),ink,5,4.4);
      tube(52,56,5,ink);
      tube(56,68,4.8,metal,.9);
      tube(68,70,.9,ink,.4);
      break;
  }
  return pen;
}
