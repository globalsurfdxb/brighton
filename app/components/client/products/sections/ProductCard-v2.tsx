"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useMotionTemplate,
  animate,
} from "framer-motion";
import AnimatedDivider from "../../animations/AnimatedDivider";
import Link from "next/link";
import { Product } from "@/app/types/product";
import { slugify } from "@/lib/utils/slugify";

export default function ProductCard({
  product,
  bgColor = "bg-cream-background",
}: {
  product: Product;
  bgColor?: string;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const [hoverReady, setHoverReady] = useState<string | null>(null);
  const reveal = isHovered && !!product.hoverImage && hoverReady === product.hoverImage;

  const radius = useMotionValue(0);
  const feather = useMotionValue(0);

  const maskImage = useMotionTemplate`radial-gradient(circle at 50% 50%, black calc(${radius}% - ${feather}%), transparent ${radius}%)`;

  useEffect(() => {
    const duration = reveal ? 0.6 : 0.4;
    const ease = [0.65, 0, 0.35, 1] as const;

    const radiusControls = animate(radius, reveal ? 110 : 0, {
      duration,
      ease,
    });

    // feather rises then fully closes to 0 — blend only visible mid-transition
    const featherControls = animate(feather, [0, 22, 0], {
      duration,
      ease,
      times: [0, 0.5, 1],
    });

    return () => {
      radiusControls.stop();
      featherControls.stop();
    };
  }, [reveal, radius, feather]);

  return (
    <Link href={`/v2/lighting/${product.slug || slugify(product.title)}`}>
      <div
        className="group cursor-pointer select-none"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div
          className={`relative flex h-[260px] items-center justify-center overflow-hidden rounded-[10px] ${bgColor} h-[316px] md:h-[400px] 2xl:h-[420px] 3xl:h-[540px]`}
        >
          {/* Base image — scales down on hover */}
          <motion.div
            className="absolute inset-0"
            animate={{ scale: reveal ? 0.83 : 1 }}
            transition={{ duration: 0.7, ease: [0.65, 0, 0.35, 1] }}
          >
            <Image
              src={product.thumbImage || "/assets/images/placeholder.png"}
              alt={product.thumbImageAlt || product.title}
              fill
              sizes="(min-width: 1536px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="object-contain pointer-events-none"
            />
          </motion.div>

          {product.hoverImage && (
            <motion.div
              className="absolute inset-0 rounded-t-2xl overflow-hidden"
              animate={{ opacity: reveal ? 1 : 0 }}
              transition={{ duration: 0.4, ease: "easeInOut" }}
              style={{
                WebkitMaskImage: maskImage,
                maskImage: maskImage,
                WebkitMaskRepeat: "no-repeat",
                maskRepeat: "no-repeat",
                pointerEvents: reveal ? "auto" : "none",
              }}
            >
              <motion.div
                className="relative h-full w-full"
                animate={{ scale: reveal ? 1 : 1.15 }}
                transition={{ duration: 0.65, ease: [0.65, 0, 0.35, 1] }}
              >
                <Image
                  src={product.hoverImage}
                  alt={product.hoverImageAlt || product.title}
                  onLoad={() => setHoverReady(product.hoverImage)}
                  fill
                  sizes="(min-width: 1536px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  className="object-cover pointer-events-none"
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(0, 0, 0, 0) 43.24%, rgba(0, 0, 0, 0.25) 100%)",
                  }}
                />
              </motion.div>
              <AnimatePresence>
                {reveal && (
                  <motion.div
                    className="absolute left-30 bottom-30"
                    initial={{ opacity: 0, y: 30, x: -30, scale: 0.6 }}
                    animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 30, x: -30, scale: 0.6 }}
                    transition={{
                      type: "spring",
                      stiffness: 200,
                      damping: 9,
                      mass: 1,
                      delay: 0.15,
                    }}
                  >
                    <Image
                      src="/assets/icons/right-top-arrow-white.svg"
                      className="invert brightness-0 pointer-events-none"
                      alt=""
                      width={40}
                      height={40}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
        <div className="mt-30">
          <h3 className="text-subtitle">{product.title}</h3>
          <AnimatedDivider
            className="mt-2.5 mb-2.5 md:mb-5 border-secondary"
            hoverColor="#0A0A0A"
          />
          <p className="text-description-3 text-description-color">
            {product.subCategory?.title}
          </p>
        </div>
      </div>
    </Link>
  );
}
