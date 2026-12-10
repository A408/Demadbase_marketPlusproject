const apiBase = (process.env.AUTH_SMOKE_API_URL || 'https://marketpulse-api-production-cb01fa2b.up.railway.app/api/v1').replace(/\/+$/, '');
const accounts = [
  { label: 'Admin', email: process.env.ADMIN_EMAIL?.trim().toLowerCase(), password: process.env.ADMIN_PASSWORD, role: 'Admin' },
  { label: 'Worker', email: process.env.WORKER_EMAIL?.trim().toLowerCase(), password: process.env.WORKER_PASSWORD, role: 'Sales Representative' }
];

if (accounts.some((account) => !account.email || !account.password)) {
  console.error('Set ADMIN_EMAIL, ADMIN_PASSWORD, WORKER_EMAIL and WORKER_PASSWORD before running the auth smoke test.');
  process.exit(1);
}

async function request(path, body, token) {
  const response = await fetch(`${apiBase}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(body)
  });
  const payload = await response.json().catch(() => ({}));
  return { response, payload };
}

try {
  for (const account of accounts) {
    const { response, payload } = await request('/auth/login', {
      email: account.email,
      password: account.password
    });

    const user = payload.data?.user;
    const token = payload.data?.accessToken;
    if (response.status !== 200 || user?.email !== account.email || user?.role !== account.role || !token) {
      throw new Error(`${account.label} login check failed (HTTP ${response.status}; expected role ${account.role}).`);
    }

    const logout = await request('/auth/logout', {}, token);
    if (logout.response.status !== 200) {
      throw new Error(`${account.label} logout check failed (HTTP ${logout.response.status}).`);
    }

    console.info(`${account.label} login and logout verified for ${account.email}.`);
  }

  const invalid = await request('/auth/login', {
    email: accounts[0].email,
    password: `${accounts[0].password}-invalid`
  });
  if (invalid.response.status !== 401) {
    throw new Error(`Invalid-password check failed (HTTP ${invalid.response.status}; expected 401).`);
  }
  console.info('Invalid-password rejection verified.');
} catch (error) {
  console.error(`Authentication smoke test failed: ${error.message}`);
  process.exitCode = 1;
}
