import { AxiosError } from "axios";
import { isDev } from "./get-env";

type E = {
  code: number;
  message: string;
};

export type ServerError = {
  error: E;
  errors?: E[];
};

// axios 1.x types response data as unknown; 0.19 typed it any (type only, the runtime is the same)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const parseAxiosError = (e: AxiosError<any>): ServerError => {
  if (e.response) {
    return {
      error: {
        code: e.response.data.error.code || e.response.status,
        message: e.response.data.error.message,
      },
    };
  }

  return {
    error: {
      code: 500,
      message: isDev()
        ? e.message || "Internal Server Error"
        : "Internal Server Error",
    },
  };
};

export const parseGeneralError = (e: Error): ServerError => {
  if (e.message) {
    return {
      error: {
        code: 500,
        message: isDev() ? e.message : "Internal Server Error",
      },
    };
  }

  return {
    error: {
      code: 500,
      message: "Internal Server Error",
    },
  };
};

export type ApiResponse<T> = {
  data: T;
};
