const RouteSummary = ({ route, safetyLevel }) => {
  // dummy data
  const data = route || {
    start: "Your location",
    destination: "123 Broadway, New York",
    safetyLevel: "Balanced",
    extraMinutes: 3,
    openBusinesses: 4,
    lightingScore: "High",
    avoidedReports: 1,
    timeOfDay: "evening",
  };

  const level = safetyLevel || data.safetyLevel;

  const getSafetyContext = (level) => {
    switch (level) {
      case "Fastest":
        return "Takes the shortest route, but may include less-lit areas.";
      case "Balanced":
        return "This route is 2 minutes longer but stays on well-lit main roads.";
      case "Safest":
        return `This route is ${data.extraMinutes} minutes longer but stays on well-lit roads and passes ${data.openBusinesses} open businesses.`;
      default:
        return "";
    }
  };

  return (
    <div className="w-full max-w-md px-4 py-5 flex flex-col gap-5 bg-white rounded-xl">
      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-900 mb-2">Route summary</h3>
          <p className="text-sm text-gray-700">{getSafetyContext(level)}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-gray-50 rounded p-2">
            <div className="text-gray-500">Lighting</div>
            <div className="font-medium text-gray-900">{data.lightingScore}</div>
          </div>
          <div className="bg-gray-50 rounded p-2">
            <div className="text-gray-500">Businesses</div>
            <div className="font-medium text-gray-900">{data.openBusinesses} open</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default RouteSummary;















// const RouteSummary = ({ route, safetyLevel }) => {
//   // dummy data
//   const data = route || {
//     start: "Your location",
//     destination: "123 Broadway, New York",
//     safetyLevel: "Balanced",
//     extraMinutes: 3,
//     openBusinesses: 4,
//     lightingScore: "High",
//     avoidedReports: 1,
//     timeOfDay: "evening",
//   };

//   const level = safetyLevel || data.safetyLevel;

//   const getSafetyContext = (level) => {
//     switch (level) {
//       case "Fastest":
//         return "Takes the shortest route, but may include less-lit areas.";
//       case "Balanced":
//         return "This route is 2 minutes longer but stays on well-lit main roads.";
//       case "Safest":
//         return `This route is ${data.extraMinutes} minutes longer but stays on well-lit roads and passes ${data.openBusinesses} open businesses.`;
//       default:
//         return "";
//     }
//   };

//   return (
//     <div className="w-100 px-4 py-5 flex flex-col gap-5 bg-white rounded-xl">
//       <div className="space-y-3">
//         <div>
//           <h3 className="text-sm font-semibold text-gray-900 mb-2">Route summary</h3>
//           <p className="text-sm text-gray-700">{getSafetyContext(level)}</p>
//         </div>

//         <div className="grid grid-cols-2 gap-2 text-xs">
//           <div className="bg-gray-50 rounded p-2">
//             <div className="text-gray-500">Lighting</div>
//             <div className="font-medium text-gray-900">{data.lightingScore}</div>
//           </div>
//           <div className="bg-gray-50 rounded p-2">
//             <div className="text-gray-500">Businesses</div>
//             <div className="font-medium text-gray-900">{data.openBusinesses} open</div>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// }

// export default RouteSummary;
