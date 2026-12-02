# Node.js / Express on GKE with Cloud Build

This repository is preconfigured for the following Google Cloud resources:

| Setting | Value |
|---|---|
| Project | `internal-sandbox-446612` |
| GKE cluster | `gowmitha-ingress` |
| Cluster location | `asia-south1-a` |
| Artifact Registry | `interns-poc-repo` |
| Image | `my-app` |
| Kubernetes namespace | `production` |
| Container port | `8080` |
| Git branch | `main` |

## Application endpoints

- `GET /` - application information
- `GET /health` - Kubernetes readiness/liveness health endpoint

## Run locally

Requires Node.js 22 or later.

```bash
npm install
npm test
npm start
```

Open `http://localhost:8080/health`.

## Build and deploy manually

Run from the repository root, with Docker and gcloud configured:

```bash
PROJECT_ID="internal-sandbox-446612"
IMAGE="asia-south1-docker.pkg.dev/${PROJECT_ID}/interns-poc-repo/my-app"

docker build -t "${IMAGE}:manual" .
docker push "${IMAGE}:manual"

gcloud container clusters get-credentials gowmitha-ingress \
  --zone asia-south1-a \
  --project "${PROJECT_ID}"

kubectl apply -f k8s/
kubectl set image deployment/my-app \
  my-app="${IMAGE}:manual" \
  --namespace production
kubectl rollout status deployment/my-app \
  --namespace production \
  --timeout=180s
```

The normal CI/CD path is the `cloudbuild.yaml` pipeline; it uses the commit's `$SHORT_SHA` as the image tag and the `gke-deploy` builder to update the manifests to the built image digest.

## Cloud Build trigger

Create a Cloud Build trigger with these settings:

- Repository: `Gowmitha2005/cloud-build-ci-cd`
- Event: Push to a branch
- Branch: `^main$`
- Configuration: `cloudbuild.yaml`
- Service account: `cloudbuild-gke-deployer@internal-sandbox-446612.iam.gserviceaccount.com`
- Build region: `asia-south1` (or your organization's approved Cloud Build region)

Connect the GitHub repository to Cloud Build using the GitHub (2nd gen) connection flow if it is not already connected. Select the custom service account above as the trigger's execution identity.

After the trigger is created, every push to `main` runs tests, builds and pushes the image, then deploys it to GKE.

## IAM prerequisites

A project administrator must grant the Cloud Build service account:

- `roles/artifactregistry.writer`
- `roles/container.clusterViewer`
- `roles/logging.logWriter`

The GKE node pool's default Compute Engine service account must have:

- `roles/artifactregistry.reader`

For this project, the default Compute Engine service account shown by the cluster is:

`196053730058-compute@developer.gserviceaccount.com`

The Kubernetes RoleBinding must bind the Cloud Build service account identity to the `cloudbuild-deployer` Role in the `production` namespace. The Role/RoleBinding have been created interactively in the cluster, but confirm that the trigger is actually running as this service account.

Useful verification:

```bash
kubectl auth can-i create deployments -n production \
  --as=cloudbuild-gke-deployer@internal-sandbox-446612.iam.gserviceaccount.com

kubectl auth can-i patch deployments -n production \
  --as=cloudbuild-gke-deployer@internal-sandbox-446612.iam.gserviceaccount.com
```

The `--as` checks require the caller to be allowed to impersonate that Kubernetes user; an authorization error from the impersonation check is not proof that the RoleBinding itself is wrong.

## Important network note

The cluster has private nodes and a public control-plane endpoint. A Cloud Build deployment can reach that endpoint only if the control-plane authorized-networks/firewall configuration permits the build worker's egress. If deployment fails with a connection timeout, check the cluster's master authorized networks and consider a Cloud Build private pool with VPC connectivity. Do not expose the control plane broadly just to make the build pass.

## Service exposure

The manifest creates a `ClusterIP` Service on port 80, forwarding to container port 8080. It does not create a public LoadBalancer or an Ingress because the ingress controller, ingress class, and hostname for this cluster have not yet been confirmed.

Once those details are known, add an Ingress resource that routes to Service `my-app:80`.

## Rollout checks

```bash
kubectl get deployment,replicaset,pods,service -n production \
  -l app.kubernetes.io/name=my-app

kubectl rollout status deployment/my-app -n production
kubectl logs deployment/my-app -n production
```
