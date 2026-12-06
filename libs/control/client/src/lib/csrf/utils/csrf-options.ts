export function csrfWriteOptions() {
   const csrf = document.cookie
      .split(';')
      .map(v => v.trim())
      .find(v => v.startsWith('mb_csrf='));
   const headers: Record<string, string> = {};
   if (csrf)
      headers['x-csrf-token'] = decodeURIComponent(
         csrf.split('=').slice(1).join('=')
      );
   return { withCredentials: true, headers };
}
