import { useEffect } from 'react';

const DEFAULT_TITLE = 'CDB - Code Debugging Battle';

const useDocumentTitle = (title) => {
  useEffect(() => {
    document.title = title;
    return () => {
      document.title = DEFAULT_TITLE;
    };
  }, [title]);
};

export default useDocumentTitle;
