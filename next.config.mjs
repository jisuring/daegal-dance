/** @type {import('next').NextConfig} */
const nextConfig = {
  // 정적 파일로 내보내서 Vercel 등 어디에나 올릴 수 있게 합니다.
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
