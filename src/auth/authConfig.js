export const msalConfig = {
  auth: {
    clientId: "d078144f-31de-4abe-9c39-ad1ca3d0bf34",
    authority: "https://login.microsoftonline.com/a7cf7fea-aba1-434b-bb71-a2dba8ee2cfc",
    redirectUri: "http://localhost:5173",
  },
  cache: {
    cacheLocation: "sessionStorage",
    storeAuthStateInCookie: false,
  },
};

export const loginRequest = {
  scopes: ["User.Read"],
};

export const API_URL = "https://1x08rabs82.execute-api.us-east-1.amazonaws.com/prod";