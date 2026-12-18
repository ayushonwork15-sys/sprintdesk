// Strict RFC-aligned email pattern matching backend authValidator & User schema.
// Rejects spaces, multiple '@', consecutive dots, leading/trailing dots, and invalid TLDs.
export const EMAIL_REGEX =
  /^[a-zA-Z0-9_%+-]+(?:\.[a-zA-Z0-9_%+-]+)*@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,24}$/;

export const validateEmail = (value = '') => {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Email address is required.';
  }
  if (trimmed.length > 254 || !EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address (e.g., name@company.com).';
  }
  return '';
};
