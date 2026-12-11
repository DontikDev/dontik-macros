import { useEffect, useRef } from "react";
import * as THREE from "three";

type Props = { selected: string; onSelect: (key: string) => void; onContextSelect?: (key: string) => void };
const rows = [
  ["ESC","F1","F2","F3","F4","GAP","F5","F6","F7","F8","GAP","F9","F10","F11","F12","GAP","PRINTSCREEN","SCROLLLOCK","PAUSE","GAP","NUMLOCK","NUMPAD_DIVIDE","NUMPAD_MULTIPLY","NUMPAD_SUBTRACT"],
  ["~","1","2","3","4","5","6","7","8","9","0","-","=","BACKSPACE","GAP","INSERT","HOME","PAGEUP","GAP","NUMPAD7","NUMPAD8","NUMPAD9","NUMPAD_ADD"],
  ["TAB","Q","W","E","R","T","Y","U","I","O","P","[","]","\\","GAP","DELETE","END","PAGEDOWN","GAP","NUMPAD4","NUMPAD5","NUMPAD6","NUMPAD_ADD"],
  ["CAPSLOCK","A","S","D","F","G","H","J","K","L",";","'","ENTER","GAP","GAP","GAP","GAP","GAP","GAP","NUMPAD1","NUMPAD2","NUMPAD3","NUMPAD_ENTER"],
  ["SHIFT","Z","X","C","V","B","N","M",",",".","/","SHIFT","GAP","GAP","UP","GAP","GAP","GAP","GAP","NUMPAD0","NUMPAD_DECIMAL"],
  ["CTRL","WIN","ALT","SPACE","ALT","MENU","CTRL","GAP","LEFT","DOWN","RIGHT"]
];
export default function Keyboard3D({selected,onSelect,onContextSelect}: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const selectedRef = useRef(selected);
  const selectRef = useRef(onSelect);
  const contextRef = useRef(onContextSelect);
  useEffect(() => { selectedRef.current = selected; }, [selected]);
  useEffect(() => { selectRef.current = onSelect; }, [onSelect]);
  useEffect(() => { contextRef.current = onContextSelect; }, [onContextSelect]);
  useEffect(() => {
    if (!mount.current) return;
    const host = mount.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#101614");
    const camera = new THREE.PerspectiveCamera(36, host.clientWidth / 360, 0.1, 100);
    camera.position.set(0, 10.5, 20.5); camera.lookAt(0, 0, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(host.clientWidth, 360); renderer.shadowMap.enabled = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);
    const board = new THREE.Group(); scene.add(board);
    const base = new THREE.Mesh(new THREE.BoxGeometry(23.4, .38, 5.4), new THREE.MeshStandardMaterial({color:"#202a26",metalness:.65,roughness:.32}));
    base.position.y = -.12; board.add(base);
    const keyMeshes: {mesh: THREE.Mesh; label:string}[] = [];
    const keyLabelTextures: THREE.CanvasTexture[] = [];
    const makeKeyLabel = (label:string, width:number) => {
      const canvas=document.createElement("canvas");
      canvas.width=512; canvas.height=256;
      const ctx=canvas.getContext("2d");
      if(ctx){
        ctx.clearRect(0,0,canvas.width,canvas.height);
        const long=label.length>5;
        const medium=label.length>3;
        const fontSize=long?48:medium?72:116;
        ctx.font=`600 ${fontSize}px "Segoe UI", Arial, sans-serif`;
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.fillStyle="rgba(255,255,255,.94)";
        ctx.shadowColor="rgba(0,0,0,.62)"; ctx.shadowBlur=12;
        ctx.fillText(label,canvas.width/2,canvas.height/2,460);
      }
      const texture=new THREE.CanvasTexture(canvas);
      texture.colorSpace=THREE.SRGBColorSpace;
      texture.anisotropy=renderer.capabilities.getMaxAnisotropy();
      keyLabelTextures.push(texture);
      const labelMesh=new THREE.Mesh(
        new THREE.PlaneGeometry(Math.max(.28,width*.82),.43),
        new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:THREE.DoubleSide})
      );
      labelMesh.rotation.x=-Math.PI/2;
      labelMesh.position.set(0,.282,0);
      return labelMesh;
    };
    const keyMat = new THREE.MeshStandardMaterial({color:"#37423d",metalness:.22,roughness:.38});
    const activeMat = new THREE.MeshStandardMaterial({color:"#6bff49",emissive:"#1c9b2b",emissiveIntensity:1.15,metalness:.15,roughness:.3});
    rows.forEach((row,ri) => {
      let x = -11.25;
      row.forEach((label,ci) => {
        if(label === "GAP"){ x += .48; return; }
        const width = label === "SPACE" ? 4.1 : ["SHIFT","BACKSPACE","ENTER","TAB","CAPSLOCK","CTRL","ALT","NUMPAD_ADD","NUMPAD_SUBTRACT","NUMPAD_ENTER"].includes(label) ? 1.12 : label === "NUMPAD0" ? 1.85 : .78;
        const geo = new THREE.BoxGeometry(width,.25,.68);
        const mesh = new THREE.Mesh(geo, keyMat.clone());
        mesh.position.set(x+width/2, .15, ri*.82-2.05);
        mesh.userData.key = label.length > 1 && label !== "SPACE" ? label : label;
        mesh.castShadow = true; board.add(mesh);
        const keyLabel=makeKeyLabel(label,width);
        keyLabel.position.x=mesh.position.x;
        keyLabel.position.z=mesh.position.z;
        board.add(keyLabel);
        keyMeshes.push({mesh,label});
        x += width + .055;
      });
    });
    scene.add(new THREE.HemisphereLight("#d8ffe7","#17221c",2.0));
    const light = new THREE.DirectionalLight("#b7ffc4",2.4); light.position.set(-4,8,6); scene.add(light);
    const glow = new THREE.PointLight("#36ff62",30,12); glow.position.set(2,2,1); scene.add(glow);
    const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
    let down = false, lastX = 0, lastY = 0, rotY = -.12, rotX = -.16;
    const onDown = (e: PointerEvent) => { down=true; lastX=e.clientX; lastY=e.clientY; };
    const onUp = () => { down=false; };
    const onMove = (e: PointerEvent) => { if(down){rotY += (e.clientX-lastX)*.006; rotX += (e.clientY-lastY)*.003; rotX=Math.max(-.55,Math.min(.2,rotX)); lastX=e.clientX;lastY=e.clientY;} };
    const pickKey = (e: MouseEvent) => {
      const rect=renderer.domElement.getBoundingClientRect();
      pointer.x=((e.clientX-rect.left)/rect.width)*2-1; pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;
      raycaster.setFromCamera(pointer,camera);
      const hit=raycaster.intersectObjects(keyMeshes.map(k=>k.mesh))[0];
      return hit ? keyMeshes.find(k=>k.mesh===hit.object)?.label : undefined;
    };
    const onClick = (e: MouseEvent) => {
      const label=pickKey(e); if(label) selectRef.current(label);
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      const label=pickKey(e);
      if(label){selectRef.current(label);contextRef.current?.(label);}
    };
    renderer.domElement.addEventListener("pointerdown",onDown);
    renderer.domElement.addEventListener("pointerup",onUp);
    renderer.domElement.addEventListener("pointerleave",onUp);
    renderer.domElement.addEventListener("pointermove",onMove);
    renderer.domElement.addEventListener("click",onClick);
    renderer.domElement.addEventListener("contextmenu",onContextMenu);
    const resize=()=>{const w=host.clientWidth;camera.aspect=w/360;camera.updateProjectionMatrix();renderer.setSize(w,360);};
    const observer=new ResizeObserver(resize); observer.observe(host);
    let frame=0;
    const animate=()=>{frame=requestAnimationFrame(animate);board.rotation.y=rotY;board.rotation.x=rotX;keyMeshes.forEach(k=>{const mat=k.mesh.material as THREE.MeshStandardMaterial; const isSelected=k.label===selectedRef.current; mat.color.set(isSelected?"#69ff4b":"#37423d");mat.emissive.set(isSelected?"#1a8c27":"#000000");mat.emissiveIntensity=isSelected?1.2:0;});renderer.render(scene,camera);};
    animate();
    return ()=>{cancelAnimationFrame(frame);observer.disconnect();renderer.domElement.removeEventListener("pointerdown",onDown);renderer.domElement.removeEventListener("pointerup",onUp);renderer.domElement.removeEventListener("pointerleave",onUp);renderer.domElement.removeEventListener("pointermove",onMove);renderer.domElement.removeEventListener("click",onClick);renderer.domElement.removeEventListener("contextmenu",onContextMenu);keyLabelTextures.forEach(texture=>texture.dispose());
      board.traverse(object=>{if(object instanceof THREE.Mesh){object.geometry.dispose();if(Array.isArray(object.material))object.material.forEach(m=>m.dispose());else object.material.dispose();}});
      renderer.dispose();host.removeChild(renderer.domElement);};
  },[]);
  return <div className="keyboard-3d" ref={mount}><div className="keyboard-glow"/></div>;
}
