const configured = import.meta.env.VITE_SERVER_URL?.trim();
const SERVER_URL = (configured || "http://localhost:4000").replace(/\/+$/, "");
const IS_DEV = import.meta.env.DEV;
export {
  IS_DEV,
  SERVER_URL
};
