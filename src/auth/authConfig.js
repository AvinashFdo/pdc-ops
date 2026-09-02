export const msalConfig = {
  auth: {
    clientId: "d078144f-31de-4abe-9c39-ad1ca3d0bf34",
    authority: "https://login.microsoftonline.com/common",
    redirectUri: window.location.origin,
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