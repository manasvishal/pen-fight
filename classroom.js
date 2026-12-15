import * as T from 'three';

// A single background pass, hidden in immersive AR. All distances are in
// screen space so the window and blackboard frame the desk on narrow phones.
export function classroom() {
  const material = new T.ShaderMaterial({
    depthWrite: false, depthTest: false,
    uniforms: { night:{value:0}, aspect:{value:1} },
    vertexShader: `varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: `varying vec2 vUv;
      uniform float night, aspect;
      float rect(vec2 p,vec2 size){
        vec2 d=abs(p)-size;
        return 1.-smoothstep(-.002,.002,max(d.x,d.y));
      }
      void main(){
        vec2 p=vUv;
        vec3 wall=vec3(.87,.83,.68),teal=vec3(.36,.54,.48);
        vec3 col=mix(teal,wall,smoothstep(.672,.675,p.y));
        if(p.y<.59){
          float depth=.8-p.y;
          vec2 floorUV=vec2((p.x-.5)*aspect,1.)/depth*1.6;
          vec2 tile=fract(floorUV);
          float grout=smoothstep(.0,.016,min(tile.x,tile.y));
          col=mix(vec3(.52,.48,.39),vec3(.65,.61,.51),grout);
          col*=.83+.17*smoothstep(.59,.72,depth);
          col*=.77+.23*smoothstep(.04,.45,length(vec2((p.x-.5)*aspect,p.y-.19)));
        }
        vec2 slate=p-vec2(.50,.775);
        col=mix(col,vec3(.41,.27,.15),rect(slate,vec2(.255,.108)));
        col=mix(col,vec3(.13,.28,.24),rect(slate,vec2(.244,.098)));
        col=mix(col,vec3(.93,.89,.72),rect(slate+vec2(.158,.094),vec2(.032,.002)));
        vec2 pane=p-vec2(.055,.768);
        col=mix(col,vec3(.28,.37,.33),rect(pane,vec2(.112,.131)));
        float glass=rect(pane,vec2(.103,.123))*(1.-rect(pane,vec2(.005,.13)))*(1.-rect(pane,vec2(.11,.004)));
        col=mix(col,vec3(.83,.93,.94),glass);
        vec2 cork=p-vec2(.931,.78);
        col=mix(col,vec3(.63,.41,.26),rect(cork,vec2(.094,.082)));
        col=mix(col,vec3(.91,.77,.51),rect(cork+vec2(.037,.012),vec2(.032,.043)));
        col=mix(col,vec3(.72,.82,.76),rect(cork-vec2(.04,.022),vec2(.024,.041)));
        float beam=1.-smoothstep(.08,.15,abs(p.x+p.y*.83-.68));
        col+=vec3(.105,.085,.04)*beam*(1.-smoothstep(.54,.69,p.y));
        col=mix(col,col*vec3(.23,.3,.42)+vec3(.015,.025,.05),night);
        gl_FragColor=vec4(col,1.);
      }`,
  });
  const backdrop = new T.Mesh(new T.PlaneGeometry(2,2), material);
  backdrop.frustumCulled=false;
  backdrop.renderOrder=-100;
  return backdrop;
}
