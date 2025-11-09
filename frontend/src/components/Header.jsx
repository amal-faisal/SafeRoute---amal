const Header = ({ className }) => {
  return (
    <div
      className={`
        w-[95%] mx-auto
        text-white font-medium px-6 py-4
        flex items-center justify-between gap-4
        flex-wrap
        sm:flex-nowrap
        ${className}
      `}
    >
      <div className="flex items-center space-x-2">
        <img src="SafeRoute.png" className="size-10" />
        <h1 className="text-xl sm:text-2xl">SafeRoute</h1>
      </div>

      <div className="sm:text-base text-sm text-right sm:text-left">
        <p>Navigate safely, not just quickly</p>
      </div>
    </div>
  );
};

export default Header;







// const Header = ({className}) => {

//     return (
//         <div className={`w-[95%] text-white font-medium b px-6 py-4 justify-between flex z-10 ${className}`}>
//             <div className="flex space-x-2">
//                 <img src="SafeRoute.png" className="size-10" />
//                 <h1>SafeRoute</h1>
//             </div>

//             <div>
//                 <p>Navigate safely, not just quickly</p>
//             </div>
//         </div>
//     );
// };

// export default Header;