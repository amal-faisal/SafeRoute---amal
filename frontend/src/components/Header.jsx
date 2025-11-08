const Header = ({className}) => {

    return (
        <div className={`w-11/12 text-white font-medium b px-6 py-4 justify-between flex z-10 ${className}`}>
            <div className="flex space-x-2">
                <img src="SafeRoute.png" className="size-10" />
                <h1>SafeRoute</h1>
            </div>

            <div>
                <p>Navigate safely, not just quickly</p>
            </div>
        </div>
    );
};

export default Header;