# MarketPulse on Oracle Cloud Always Free (Ubuntu ARM)

This deployment bundle runs the existing backend Dockerfile on an OCI Ubuntu VM. It keeps MongoDB Atlas as the database and does not modify the Vercel frontend or Railway service.

## Important safeguards

- Create only a compute shape explicitly marked **Always Free eligible** in your OCI home region. Availability is not guaranteed.
- Do not create paid load balancers, paid block volumes, or other billable resources.
- Keep the existing Railway service and Vercel frontend unchanged until the new backend is fully tested.
- Never commit `deploy/oci/.env`; it contains production secrets.
- This setup binds port 5000 to localhost only. Do not open port 5000 to the public internet.
- Add HTTPS with a reverse proxy and a domain before switching the frontend to the new API.
- OCI may reclaim eligible idle compute instances under its Always Free idle-resource policy. This is not a guaranteed no-reclamation host.

## Deploy on the VM

1. Create an Ubuntu ARM VM using an Always Free eligible shape.
2. Add an SSH public key during instance creation and allow inbound TCP 22 from your own public IP in the subnet security rules.
3. SSH into the VM.
4. Run:

   ```bash
   curl -fsSL https://raw.githubusercontent.com/A408/Demadbase_marketPlusproject/deploy/oci-always-free/deploy/oci/bootstrap.sh -o /tmp/marketpulse-bootstrap.sh
   sudo bash /tmp/marketpulse-bootstrap.sh
   ```

5. When prompted, enter the existing MongoDB Atlas URI and (optionally) the Groq API key. Do not paste secrets into chat or commit them to GitHub.

The script installs Docker, clones this deployment branch, creates a protected environment file on the VM, builds the existing `backend/Dockerfile`, and starts the API with a restart policy.

## Verify

On the VM:

```bash
docker compose -f /opt/marketpulse/deploy/oci/compose.yaml ps
curl -i http://127.0.0.1:5000/api/v1/health
curl -i http://127.0.0.1:5000/api/v1/ready
```

The public API URL is not ready until HTTPS reverse proxy and DNS are configured. Do not change the Vercel `VITE_API_URL` before health, readiness, authentication, CORS, and Socket.IO are verified.
