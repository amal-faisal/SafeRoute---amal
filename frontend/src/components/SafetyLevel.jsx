const safetyOptions = [
  {
    id: "Fastest",
    label: "Fastest",
    description: "Shortest time, may cut through streets",
  },
  {
    id: "Balanced",
    label: "Balanced",
    description: "Good lighting + reasonable time",
  },
  {
    id: "Safest",
    label: "Safest",
    description: "Sticks to main/well-lit roads, may add minutes"
  }
];

const SafetyLevel = ({ selectedLevel, onLevelChange }) => {
  return (
    <div className="w-full max-w-md px-4 py-5 flex flex-col bg-white rounded-xl">
      <label className="block text-sm font-medium mb-2">
        Safety level
      </label>
      <div className="space-y-2">
        {safetyOptions.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => onLevelChange && onLevelChange(option.id)}
            className={`w-full p-3 rounded-lg border-2 transition-all ${
              selectedLevel === option.id
                ? "border-black/90 bg-black/10"
                : "border-black/20 hover:border-black/90"
            }`}
          >
            <div className="font-medium text-black">{option.label}</div>
            <div className="text-xs">{option.description}</div>
          </button>
        ))}
      </div>
    </div>
  );
};

export default SafetyLevel;





















// const safetyOptions = [
//   {
//     id: "Fastest",
//     label: "Fastest",
//     description: "Shortest time, may cut through streets",
//   },
//   {
//     id: "Balanced",
//     label: "Balanced",
//     description: "Good lighting + reasonable time",
//   },
//   {
//     id: "Safest",
//     label: "Safest",
//     description: "Sticks to main/well-lit roads, may add minutes"
//   }
// ];

// const SafetyLevel = ({ selectedLevel, onLevelChange }) => {
//   return (
//     <div className="w-100 px-4 py-5 flex flex-col bg-white rounded-xl">
//       <label className="block text-sm font-medium mb-2">
//         Safety level
//       </label>
//       <div className="space-y-2">
//         {safetyOptions.map((option) => (
//           <button
//             key={option.id}
//             type="button"
//             onClick={() => onLevelChange && onLevelChange(option.id)}
//             className={`w-full p-3 rounded-lg border-2 transition-all ${
//               selectedLevel === option.id
//                 ? "border-black/90 bg-black/10"
//                 : "border-black/20 hover:border-black/90"
//             }`}
//           >
//             <div className="font-medium text-black">{option.label}</div>
//             <div className="text-xs">{option.description}</div>
//           </button>
//         ))}
//       </div>
//     </div>
//   );
// };

// export default SafetyLevel;
