import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { loadInitialData } from "../../Frames/actions";
import { presentationLoaded } from "../actions";

// Loads a presentation into the store whenever the id changes.
//
// `hasLoadedRef` guards the debounced save so it can never overwrite the DB
// with the default (empty) state before the initial load for this
// presentation has completed. It is reset on every presentation change.
export function usePresentationLoader(presentationId: string) {
  const dispatch = useDispatch();
  const [isLoading, setIsLoading] = useState(false);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    hasLoadedRef.current = false;
    setIsLoading(true);
    const getData = async () => {
      const res = await fetch(`/api/presentations/${presentationId}`);
      const data = await res.json();
      dispatch(loadInitialData(data));
      dispatch(presentationLoaded(presentationId));
      hasLoadedRef.current = true;
      setIsLoading(false);
    };
    getData();
  }, [presentationId, dispatch]);

  return { isLoading, hasLoadedRef };
}
