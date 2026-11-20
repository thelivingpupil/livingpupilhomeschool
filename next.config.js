module.exports = {
  async redirects() {
    return [
      {
        source: '/account/affiliate',
        destination: '/account',
        permanent: true,
      },
      {
        source: '/account/admin/affiliates',
        destination: '/account/admin',
        permanent: true,
      },
      {
        source: '/join',
        destination: '/',
        permanent: true,
      },
    ];
  },
  images: {
    domains: [
      'images.pexels.com',
      'cdn.sanity.io',
      'platform-lookaside.fbsbx.com',
      'lh3.googleusercontent.com',
      'firebasestorage.googleapis.com',
    ],
  },
  reactStrictMode: true,
  trailingSlash: false,
};
