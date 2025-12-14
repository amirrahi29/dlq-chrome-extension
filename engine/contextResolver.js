function resolveContext() {
  try {
    return {
      hostname: location.hostname || "*",
      url: location.href || ""
    };
  } catch {
    return { hostname: "*", url: "" };
  }
}
