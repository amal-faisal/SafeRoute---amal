import { CheckCircle2, AlertCircle } from "lucide-react";

export default function SafetyInsights({ route }) {
  // fallback dummy data if no route is passed
  const data = route || {
    lightingScore: "High",
    openBusinesses: 5,
    avoidedReports: 2,
    timeOfDay: "night",
  };

  const insights = [
    {
      icon: CheckCircle2,
      label: "Lighting data",
      status: "checked",
      details: data.lightingScore === "High" ? "Well-lit route" : "Mixed lighting",
    },
    {
      icon: CheckCircle2,
      label: "Open businesses",
      status: "checked",
      details: `${data.openBusinesses} active businesses along route`,
    },
    {
      icon: CheckCircle2,
      label: "Time-of-day adjustment",
      status: "checked",
      details: `Optimized for ${data.timeOfDay}`,
    },
    {
      icon: AlertCircle,
      label: "User reports",
      status: "warning",
      details: `${data.avoidedReports} reports avoided`,
    },
  ];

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
    </div>
  );
}






















// import { CheckCircle2, AlertCircle } from "lucide-react";

// export default function SafetyInsights({ route }) {
//   // fallback dummy data if no route is passed
//   const data = route || {
//     lightingScore: "High",
//     openBusinesses: 5,
//     avoidedReports: 2,
//     timeOfDay: "night",
//   };

//   const insights = [
//     {
//       icon: CheckCircle2,
//       label: "Lighting data",
//       status: "checked",
//       details: data.lightingScore === "High" ? "Well-lit route" : "Mixed lighting",
//     },
//     {
//       icon: CheckCircle2,
//       label: "Open businesses",
//       status: "checked",
//       details: `${data.openBusinesses} active businesses along route`,
//     },
//     {
//       icon: CheckCircle2,
//       label: "Time-of-day adjustment",
//       status: "checked",
//       details: `Optimized for ${data.timeOfDay}`,
//     },
//     {
//       icon: AlertCircle,
//       label: "User reports",
//       status: "warning",
//       details: `${data.avoidedReports} reports avoided`,
//     },
//   ];

//   return (
//     <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
//       <h3 className="text-sm font-semibold text-gray-900 mb-4">Safety insights</h3>
//       <div className="space-y-3">
//         {insights.map((insight, idx) => {
//           const Icon = insight.icon;
//           const iconColor =
//             insight.status === "checked"
//               ? "text-green-600"
//               : "text-yellow-500";

//           return (
//             <div key={idx} className="flex gap-3">
//               <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} />
//               <div className="flex-1">
//                 <div className="text-sm font-medium text-gray-900">{insight.label}</div>
//                 <div className="text-xs text-gray-500 mt-0.5">{insight.details}</div>
//               </div>
//             </div>
//           );
//         })}
//       </div>
//     </div>
//   );
// }
