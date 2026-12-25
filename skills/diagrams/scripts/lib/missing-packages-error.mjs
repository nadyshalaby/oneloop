/** The packages this skill needs are not installed on this machine yet. */
export class MissingPackagesError extends Error {
  constructor(name, folder, options) {
    super(`${name} is not installed in ${folder}: run "bash setup.sh" in the skill's scripts folder once, then try again`, options);
    this.name = 'MissingPackagesError';
  }
}
