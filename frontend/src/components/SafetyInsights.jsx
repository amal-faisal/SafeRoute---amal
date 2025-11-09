import { CheckCircle2, AlertCircle } from "lucide-react";

const DEFAULT_SOCIAL_MESSAGE = "No recent safety-related posts detected on X across the expanded search tiers.";

export default function SafetyInsights({ route }) {
  const safetyScore = route?.safetyScore ?? route?.features?.[0]?.properties?.safetyScore;
  const safetyLevel = route?.safetyLevel ?? route?.features?.[0]?.properties?.safetyLevel;
  const durationMinutes = route?.duration ? Math.round(route.duration / 60) : null;
  const distanceKm = route?.distance ? (route.distance / 1000).toFixed(2) : null;
  const socialSignals = route?.socialSignals ?? route?.features?.[0]?.properties?.socialSignals;
  const incidents = Array.isArray(socialSignals?.incidents) ? socialSignals.incidents : [];
  const summary = socialSignals?.incidentSummary || DEFAULT_SOCIAL_MESSAGE;
  const streetNames = Array.isArray(socialSignals?.streetNames) ? socialSignals.streetNames : [];
  const queryModes = Array.isArray(socialSignals?.queryModes)
    ? socialSignals.queryModes
    : socialSignals?.queryMode
      ? [socialSignals.queryMode]
      : [];
  const placeContext = socialSignals?.placeContext;

  const modeLabels = {
    "point-radius": "geo radius",
    "bounding-box": "geo fallback",
    "text-fallback": "city keywords",
    mixed: "mixed",
    none: "unspecified"
  };

  const queryModeLabel = queryModes.length
    ? queryModes.map((mode) => modeLabels[mode] || mode).join(", ")
    : null;

  const insights = [
    {
      icon: CheckCircle2,
      label: "Safety score",
      status: safetyScore != null && safetyScore >= 60 ? "checked" : "warning",
      details:
        safetyScore != null
          ? `${Math.round(safetyScore)} / 100${safetyLevel ? ` • ${safetyLevel} safety` : ""}`
          : "Request a route to view its safety score.",
    },
    {
      icon: CheckCircle2,
      label: "Trip length",
      status: "checked",
      details:
        durationMinutes != null && distanceKm != null
          ? `${durationMinutes} min • ${distanceKm} km`
          : "Distance and duration will appear once a route is calculated.",
    },
    {
      icon: CheckCircle2,
      label: "Route summary",
      status: "checked",
      details:
        route?.explanation ||
        "After a route is generated we'll summarize key safety considerations here.",
    },
  ];

  const topIncidents = incidents.slice(0, 3);

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm w-full max-w-sm">
      <h3 className="text-sm font-semibold text-gray-900 mb-4">Safety insights</h3>

      <div className="space-y-3">
        {insights.map((insight, idx) => {
          const Icon = insight.icon;
          const iconColor =
            insight.status === "checked"
              ? "text-green-600"
              : "text-yellow-500";

          return (
            <div key={idx} className="flex gap-3">
              <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} />
              <div className="flex-1">
                <div className="text-sm font-medium text-gray-900">{insight.label}</div>
                <div className="text-xs text-gray-500 mt-0.5">{insight.details}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 border-t border-gray-100 pt-4">
        <div className="flex gap-3">
          <AlertCircle className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="text-sm font-semibold text-gray-900">Social signals</div>
            <div className="text-xs text-gray-500 mt-0.5">{summary}</div>
            {streetNames.length > 0 && (
              <div className="text-[11px] text-gray-400 mt-2">
                Streets monitored: {streetNames.slice(0, 5).join(', ')}
                {streetNames.length > 5 ? '…' : ''}
              </div>
            )}
            {queryModeLabel && (
              <div className="text-[11px] text-gray-300 mt-1">
                Search tiers: {queryModeLabel}
              </div>
            )}
            {placeContext && (
              <div className="text-[11px] text-gray-300 mt-1">
                City terms: {placeContext}
              </div>
            )}
          </div>
        </div>

        {topIncidents.length > 0 && (
          <ul className="mt-3 space-y-3">
            {topIncidents.map((incident) => (
              <li
                key={incident.id}
                className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2"
              >
                <div className="flex items-center justify-between text-[11px] uppercase tracking-wide text-gray-400">
                  <span>{incident.placeName || "Nearby area"}</span>
                  <span>{formatRelativeHours(incident.hoursAgo)}</span>
                </div>
                <p className="text-xs text-gray-700 mt-2">
                  {incident.url ? (
                    <a
                      href={incident.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-600 hover:underline"
                    >
                      {truncateText(incident.text)}
                    </a>
                  ) : (
                    truncateText(incident.text)
                  )}
                </p>
                {incident.keywords?.length > 0 && (
                  <div className="mt-2 text-[11px] text-gray-400">
                    Keywords: {incident.keywords.join(", ")}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function formatRelativeHours(hoursAgo) {
  if (hoursAgo == null) {
    return "recently";
  }
  if (hoursAgo < 1) {
    return "<1 hr ago";
  }
  if (hoursAgo < 24) {
    const hours = Math.round(hoursAgo);
    return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  }
  const days = Math.round(hoursAgo / 24);
  if (days < 7) {
    return `${days} day${days === 1 ? "" : "s"} ago`;
  }
  const weeks = Math.round(days / 7);
  return `${weeks} week${weeks === 1 ? "" : "s"} ago`;
}

function truncateText(text, limit = 220) {
  if (!text) {
    return "";
  }
  if (text.length <= limit) {
    return text;
  }
  return `${text.slice(0, limit - 1)}…`;
}
