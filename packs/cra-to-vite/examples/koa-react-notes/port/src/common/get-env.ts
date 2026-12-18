export const isDev = () => {
  const env = import.meta.env.MODE || "development";

  if (env === "development") {
    return true;
  }

  return false;
};

export const isProd = () => {
  const env = import.meta.env.MODE || "development";

  if (env === "production") {
    return true;
  }

  return false;
};

export const isTesting = () => {
  const env = import.meta.env.MODE || "development";

  if (env === "test") {
    return true;
  }

  return false;
};
