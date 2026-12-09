/** @type {import('next').NextConfig} */
const exportarEstatico = process.env.NEXT_EXPORT === "true";

const configuracionNext = {
  reactStrictMode: true,
  ...(exportarEstatico
    ? {
        output: "export",
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
};

export default configuracionNext;
