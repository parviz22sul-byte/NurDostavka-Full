import { Link } from "react-router-dom";
import { AppFrame } from "@/components/app/Shell";

const NotFound = () => (
  <AppFrame className="night text-white">
    <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
      <p className="font-display text-6xl font-semibold gold-text">404</p>
      <p className="mt-3 text-white/70">Такой страницы нет</p>
      <Link to="/" className="press gold-btn mt-8 rounded-2xl px-6 py-3 font-semibold">
        На главную
      </Link>
    </div>
  </AppFrame>
);

export default NotFound;
