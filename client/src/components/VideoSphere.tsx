import { useRef, useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

interface VideoSphereProps {
  stream: MediaStream | null;
  fallbackUrl?: string;
}

export function VideoSphere({ stream, fallbackUrl }: VideoSphereProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { gl } = useThree();

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }

    if (stream) {
      const video = document.createElement("video");
      video.autoplay = true;
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      videoRef.current = video;

      const texture = new THREE.VideoTexture(video);
      texture.colorSpace = gl.outputColorSpace;
      texture.mapping = THREE.EquirectangularReflectionMapping;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;

      if (meshRef.current) {
        const mat = meshRef.current.material as THREE.MeshBasicMaterial;
        const prevTexture = mat.map;
        mat.map = texture;
        mat.needsUpdate = true;
        prevTexture?.dispose();
      }

      video.play().catch(() => {});
      return () => {
        video.pause();
        video.srcObject = null;
        texture.dispose();
      };
    }
  }, [stream, gl.outputColorSpace]);

  useEffect(() => {
    if (!stream && fallbackUrl && meshRef.current) {
      const video = document.createElement("video");
      video.src = fallbackUrl;
      video.crossOrigin = "anonymous";
      video.loop = true;
      video.muted = true;
      video.playsInline = true;
      videoRef.current = video;

      const texture = new THREE.VideoTexture(video);
      texture.colorSpace = gl.outputColorSpace;
      texture.mapping = THREE.EquirectangularReflectionMapping;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;

      const mat = meshRef.current.material as THREE.MeshBasicMaterial;
      const prevTexture = mat.map;
      mat.map = texture;
      mat.needsUpdate = true;
      prevTexture?.dispose();

      video.play().catch(() => {});
      return () => {
        video.pause();
        video.src = "";
        texture.dispose();
      };
    }
  }, [stream, fallbackUrl, gl.outputColorSpace]);

  return (
    <mesh ref={meshRef} scale={[1, 1, 1]}>
      <sphereGeometry args={[100, 64, 32]} />
      <meshBasicMaterial
        map={null}
        side={THREE.BackSide}
        toneMapped={false}
      />
    </mesh>
  );
}
