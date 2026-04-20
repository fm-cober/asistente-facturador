const axios = require("axios");
const https = require("https");

const BASE_URL = process.env.GECROS_BASE_URL;
const TOKEN_URL = process.env.GECROS_TOKEN_URL;

const httpsAgent = new https.Agent({
  rejectUnauthorized: false,
});

let accessToken = null;
let tokenExpiresAt = 0;

async function getToken() {
  const now = Date.now();

  if (accessToken && now < tokenExpiresAt - 60_000) {
    return accessToken;
  }

  const body = new URLSearchParams({
    grant_type: "password",
    client_id: process.env.GECROS_CLIENT_ID,
    username: process.env.GECROS_USERNAME,
    password: process.env.GECROS_PASSWORD,
  });

  const { data } = await axios.post(TOKEN_URL, body.toString(), {
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    httpsAgent,
  });

  accessToken = data.access_token;
  tokenExpiresAt = now + (data.expires_in || 3600) * 1000;

  return accessToken;
}

const apiClient = axios.create({
  baseURL: BASE_URL,
  httpsAgent,
  timeout: 60000,
});

apiClient.interceptors.request.use(async (config) => {
  const token = await getToken();
  config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/**
 * Creates an axios client that uses the given user token
 * for Authorization: Bearer <token>.
 */
function createUserClient(userToken) {
  const client = axios.create({
    baseURL: BASE_URL,
    httpsAgent,
    timeout: 60000,
  });

  client.interceptors.request.use((config) => {
    config.headers.Authorization = `Bearer ${userToken}`;
    return config;
  });

  return client;
}

module.exports = {
  apiClient,
  getToken,
  createUserClient,
};