function resolveContext() {
  try {
    return {
      site: location.hostname || "*",
      hostname: location.hostname || "*",
      url: location.href || ""
    };
  } catch {
    return { site: "*", hostname: "*", url: "" };
  }
}
