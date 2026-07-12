export const getBackendUrl = (): string => {
  const envUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://a-aquizbackend.onrender.com';
  if (typeof window !== 'undefined' && envUrl.includes('localhost')) {
    // If the frontend is loaded via a LAN IP or public domain, rewrite 'localhost' in the backend URL 
    // to match the browser's hostname, so that the client can communicate with the backend.
    return envUrl.replace('localhost', window.location.hostname);
  }
  return envUrl;
};

