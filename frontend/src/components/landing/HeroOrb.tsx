"use client";

import { useEffect, useRef, useState } from "react";

// Noise-displaced sphere: simplex noise moves the surface; the colour is a fresnel rim (dark core, glowing edge)
const VERTEX = /* glsl */ `
uniform float uTime;
uniform float uAmp;
varying vec3 vNormal;
varying vec3 vView;
varying float vNoise;

vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}

void main(){
  float n = snoise(normal * 1.4 + vec3(uTime * 0.18)) * 0.6 + snoise(normal * 3.2 - vec3(uTime * 0.25)) * 0.15;
  vNoise = n;
  vec3 pos = position + normal * n * uAmp;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

const FRAGMENT = /* glsl */ `
uniform float uTime;
varying vec3 vNormal;
varying vec3 vView;
varying float vNoise;

void main(){
  float fres = pow(1.0 - max(dot(vNormal, vView), 0.0), 2.4);
  // indigo -> fuchsia -> sky, drifting with the surface noise and time
  vec3 indigo = vec3(0.40, 0.42, 1.00);
  vec3 fuchsia = vec3(0.93, 0.45, 0.98);
  vec3 sky = vec3(0.35, 0.80, 1.00);
  float t = 0.5 + 0.5 * sin(vNoise * 3.0 + uTime * 0.4 + vNormal.y * 2.0);
  vec3 rim = mix(mix(indigo, fuchsia, t), sky, smoothstep(0.3, 1.0, vNormal.x * 0.5 + 0.5) * 0.6);
  vec3 core = vec3(0.02, 0.02, 0.05) + indigo * 0.05;
  // thin bright bands across the surface, like light on liquid glass
  float bands = smoothstep(0.92, 1.0, sin(vNoise * 18.0 + uTime * 0.6)) * 0.35;
  vec3 col = mix(core, rim, fres) + rim * bands * (0.3 + fres);
  gl_FragColor = vec4(col, 0.35 + fres * 0.65);
}
`;

/**
 * The hero's 3D element: a slowly morphing, liquid-glass orb drawn with WebGL (three.js).
 * three.js is loaded on demand after the page is interactive, rendering stops while the orb
 * is off screen or the tab is hidden, and reduced-motion users get a single still frame.
 * If WebGL is unavailable a CSS gradient orb is shown instead.
 */
export function HeroOrb({ className = "" }: { className?: string }) {
    const host = useRef<HTMLDivElement>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const el = host.current;
        if (!el) return;
        let disposed = false;
        let cleanup = () => {};

        import("three")
            .then((THREE) => {
                if (disposed) return;
                let renderer: InstanceType<typeof THREE.WebGLRenderer>;
                try {
                    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
                } catch {
                    setFailed(true);
                    return;
                }
                renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
                renderer.setClearColor(0x000000, 0);
                el.appendChild(renderer.domElement);
                renderer.domElement.style.width = "100%";
                renderer.domElement.style.height = "100%";

                const scene = new THREE.Scene();
                const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
                camera.position.z = 6;

                const uniforms = { uTime: { value: 0 }, uAmp: { value: 0.24 } };
                const orb = new THREE.Mesh(
                    new THREE.IcosahedronGeometry(1.5, 72),
                    new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true })
                );
                scene.add(orb);

                // a faint ring of particles around the orb for depth
                const COUNT = 900;
                const pts = new Float32Array(COUNT * 3);
                for (let i = 0; i < COUNT; i++) {
                    const a = Math.random() * Math.PI * 2;
                    const r = 2.3 + Math.random() * 1.6;
                    pts[i * 3] = Math.cos(a) * r;
                    pts[i * 3 + 1] = (Math.random() - 0.5) * 0.5;
                    pts[i * 3 + 2] = Math.sin(a) * r;
                }
                const ringGeo = new THREE.BufferGeometry();
                ringGeo.setAttribute("position", new THREE.BufferAttribute(pts, 3));
                const ring = new THREE.Points(
                    ringGeo,
                    new THREE.PointsMaterial({ color: 0xa5b4fc, size: 0.018, transparent: true, opacity: 0.55, depthWrite: false })
                );
                ring.rotation.x = 0.35;
                scene.add(ring);

                const resize = () => {
                    const { width, height } = el.getBoundingClientRect();
                    if (!width || !height) return;
                    renderer.setSize(width, height, false);
                    camera.aspect = width / height;
                    camera.updateProjectionMatrix();
                };
                resize();
                const ro = new ResizeObserver(resize);
                ro.observe(el);

                // gentle mouse parallax
                const target = { x: 0, y: 0 };
                const onMove = (e: PointerEvent) => {
                    target.x = (e.clientX / window.innerWidth - 0.5) * 0.6;
                    target.y = (e.clientY / window.innerHeight - 0.5) * 0.4;
                };
                window.addEventListener("pointermove", onMove, { passive: true });

                const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                let visible = true;
                let raf = 0;
                const clock = new THREE.Clock();
                const frame = () => {
                    raf = 0;
                    const t = clock.getElapsedTime();
                    uniforms.uTime.value = t;
                    orb.rotation.y += (target.x + t * 0.08 - orb.rotation.y) * 0.04;
                    orb.rotation.x += (target.y - orb.rotation.x) * 0.04;
                    ring.rotation.y = t * 0.05;
                    renderer.render(scene, camera);
                    if (!still && visible && !document.hidden) raf = requestAnimationFrame(frame);
                };
                const start = () => {
                    if (!raf && !still) raf = requestAnimationFrame(frame);
                };
                const io = new IntersectionObserver(([e]) => {
                    visible = e.isIntersecting;
                    if (visible) start();
                });
                io.observe(el);
                const onVis = () => !document.hidden && start();
                document.addEventListener("visibilitychange", onVis);
                frame();

                cleanup = () => {
                    cancelAnimationFrame(raf);
                    io.disconnect();
                    ro.disconnect();
                    window.removeEventListener("pointermove", onMove);
                    document.removeEventListener("visibilitychange", onVis);
                    orb.geometry.dispose();
                    (orb.material as InstanceType<typeof THREE.ShaderMaterial>).dispose();
                    ringGeo.dispose();
                    (ring.material as InstanceType<typeof THREE.PointsMaterial>).dispose();
                    renderer.dispose();
                    renderer.domElement.remove();
                };
            })
            .catch(() => setFailed(true));

        return () => {
            disposed = true;
            cleanup();
        };
    }, []);

    return (
        <div ref={host} className={`relative ${className}`} aria-hidden="true">
            {failed && (
                <div className="absolute inset-[18%] rounded-full bg-[radial-gradient(circle_at_30%_30%,rgba(165,180,252,0.5),rgba(99,102,241,0.25)_40%,rgba(217,70,239,0.15)_65%,transparent_72%)] blur-sm" />
            )}
        </div>
    );
}
