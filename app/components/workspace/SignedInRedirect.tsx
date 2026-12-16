import { backendConfigured, LAST_USER_KEY } from "@/utils/backend/config";
import HomeRedirect from "@/app/HomeRedirect";

/**
 * A front page only signed-out visitors see: anyone signed in on this device
 * goes straight to `to`, before the page paints on a fresh load, and through
 * the router when they arrive inside the app.
 */
export default function SignedInRedirect({ to }: { to: string }) {
  return (
    <>
      {backendConfigured && (
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem(${JSON.stringify(LAST_USER_KEY)}))location.replace(${JSON.stringify(to)})}catch(e){}`,
          }}
        />
      )}
      <HomeRedirect to={to} />
    </>
  );
}
