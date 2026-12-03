import { defineRailway, github, project, service } from "railway/iac";
// This repository manages only its own resources in the environment. Other
// repositories export their own partial name.
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "my-community-web";
export default defineRailway(() => {
  const myCommunityWeb = service("my-community-web", {
    source: github("Citizen-Infra/my-community", { branch: "master", checkSuites: false, rootDirectory: "/" }),
    build: { buildCommand: "npm --prefix web ci && npm --prefix web run build", buildEnvironment: "V3", builder: "RAILPACK", watchPatterns: ["web/**", "extension/src/**", "railway.json"] },
    start: "node web/server.mjs",
    healthcheck: "/health",
    healthcheckTimeout: 30,
    replicas: { "europe-west4-drams3a": 1 },
    deploy: {
      restartPolicyType: "ON_FAILURE",
      restartPolicyMaxRetries: 3,
    },
    domains: ["my.citizeninfra.org"],
  });

  return project("My Community", {
    variables: { managed: false },
    resources: [myCommunityWeb],
  });
});
