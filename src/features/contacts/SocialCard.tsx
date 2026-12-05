"use client";

import { useEffect, useRef } from "react";
import {
  loadAsciiFont,
  mountAsciiScene,
  type AsciiSceneHandle,
} from "@/shared/ascii/mountAsciiScene";
import type { SocialProfile } from "./contactDetails";
import { createLogoDrawer, type LogoState } from "./logoScene";
import styles from "./contacts.module.css";

export function SocialCard({
  id,
  name,
  handle,
  href,
}: Readonly<SocialProfile>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<AsciiSceneHandle<LogoState> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;

    void loadAsciiFont()
      .then((fontFamily) => {
        if (disposed) return;
        handleRef.current = mountAsciiScene(canvas, {
          draw: createLogoDrawer(id),
          fontFamily,
          fontSize: 11,
          fps: 30,
          initialState: { hovered: false },
        });
      })
      .catch((error: unknown) => {
        if (!disposed) {
          console.error("Unable to initialize a contact logo scene", error);
        }
      });

    return () => {
      disposed = true;
      handleRef.current?.dispose();
      handleRef.current = null;
    };
  }, [id]);

  const setHovered = (hovered: boolean) => {
    if (handleRef.current) handleRef.current.state = { hovered };
  };

  return (
    <a
      className={styles.social}
      href={href}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      <canvas ref={canvasRef} className={styles.logo} aria-hidden="true" />
      <span className={styles.socialName}>{name}</span>
      <span className={styles.socialHandle}>{handle}</span>
    </a>
  );
}
