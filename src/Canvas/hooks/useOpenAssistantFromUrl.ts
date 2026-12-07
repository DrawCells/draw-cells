import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { openRightPanel } from "../../Sidebars/actions";

// `/presentations/<id>?assistant=1` opens the editor with the assistant
// showing (the home page's "Create with AI"). The parameter is dropped from the
// URL once read, so a reload or a copied link opens the editor as usual. With
// the ai_agent flag off, PropertiesSidebar shows Properties instead.
export const OPEN_ASSISTANT_PARAM = "assistant";

export function useOpenAssistantFromUrl() {
  const dispatch = useDispatch();

  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(OPEN_ASSISTANT_PARAM)) return;
    dispatch(openRightPanel("assistant"));
    url.searchParams.delete(OPEN_ASSISTANT_PARAM);
    window.history.replaceState(null, "", url);
  }, [dispatch]);
}
