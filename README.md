# DHSC Compass

## Alpha prototype

The alpha prototype code now belongs in `src/alpha-prototype`. Support scripts remain in the root of the repository for running the prototype locally.

### Running it Locally

#### Quickly getting it running: Mac

If you haven't already, install [Docker](https://www.docker.com/) on your computer.

If you don't have one already, sign up for a [GitHub account](https://github.com/) and ask Andy to add you to the [Register Dynamics organisation](https://github.com/register-dynamics).

If you haven't already, install [Github Desktop](https://desktop.github.com/download/), [Git Fork](https://git-fork.com/), or another git client and use it to clone [this repository](https://github.com/register-dynamics/dhsc-compass-alpha-procurement-prototype) - here is a guide for [how to do that in GitHub Desktop](https://docs.github.com/en/desktop/adding-and-cloning-repositories/cloning-a-repository-from-github-to-github-desktop). This creates a local copy of the app on your computer.

Open the Terminal app to get a shell prompt, and go to the directory where you checked out the git repo. If you are familiar with the shell, you can use the `cd` command to go there; if not, you can drag the folder from the Finder into the terminal window and it should go there fore you.

Then type this command into the terminal window:

```sh
./run-alpha.sh
```

This will build a docker container and run the app. Visit http://localhost:3000/ to see it. If it's not working, ask a somebody who's done this before and we'll figure it out and improve these instructions!

Press Ctrl+C in the shell to stop it.

The running container is given live access to the checked-out copy of the source code, so edits you make should be reflected immediately and not requiring rebuilding the thing.

For further information on GitHub Desktop (and how to use it to submit your changes back to the repository) can be found:

- [Getting Started with GitHub Desktop](https://docs.github.com/en/desktop/overview/getting-started-with-github-desktop)
- [Choose whichever YouTube tutorial matches your style](https://www.youtube.com/results?search_query=github+desktop+tutorial)

Please ensure to create a new branch for any work you do and push that to the repository - don't commit straight to the `main` branch, please!

#### Quickly getting it running: Linux (or Mac in a terminal)

Install [Docker](https://www.docker.com/) on your computer.

Running this command from a terminal:

```sh
./run-alpha.sh
```

...will build a docker container and run the app. Visit http://localhost:3000/ to see it.

Press Ctrl+C in the shell to stop it.

The running container is given live access to the checked-out copy of the source code, so edits you make should be reflected immediately and not requiring rebuilding the thing.

### The included fake test data

In the include fake test data, the "Heart Age Assessment Tool" has evidence cards linking to documents, so search for that if you want to see them.

### Advanced usage

If you'd like to run it on a different port, run:

```sh
./run-alpha.sh -p PORT_NUMBER
```

If you'd like to use your own database rather than having one build from fake test data, put that database in a sqlite3 file called `database.db` and run:

```sh
./run-alpha.sh --use-my-db
```

You can combine both options:

```sh
./run-alpha.sh -p PORT_NUMBER --use-my-db
```

### How the Site Works

It's an [NHS Prototype Kit](https://prototype-kit.service-manual.nhs.uk/) app so look at their docs for details.

The build.sh script just builds a container based on node 24; the run-alpha.sh script runs build.sh and then runs it with $PWD mounted over /compass. Read them and the Dockerfile, there's no surprises.

In future we might make build.sh build two container images: one for prod use (with the site files actually built in) and one for dev use (with the files omitted as we'll mount them in, and a local database, and any automated test tools we want integreated). Then run-alpha.sh can use the latter.

## Beta app

The beta app belongs in `src/beta-app`. It is a separate app from the alpha prototype, and will be built and deployed separately.

### Running it locally

#### Pre-requisites

- Node.js 26 or later

#### Running the app

Run `./run-beta.sh` to run the beta app. It will be available at http://localhost:3001/.

The first time you run it, it won't have any data - but while it's running (in a separate terminal window) you can run the `./load-fake-data.sh` script to load a bunch of fake data into the database. It will stay there when you restart, you don't need to do this every time (but see below for instructions to blank the database if you want to reload some new fake data).

There is a test user seeded into the database for logging in to the beta app:

- Username: `test@example.com`
- Password: `northsouth`

If you want to add your own users, you can do so by adding them to the `users` table in the database. Passwords must be hashed using Argon2id, which can be done using the generate-password-hash script in `src/beta-app/scripts/generate-password-hash.ts`. For example, to generate a hash for the password `mypassword`, run:

```bash
node scripts/generate-password-hash.js mypassword
```

and then use that value in the `password_hash` column when adding a new user to the `users` table.

#### Getting into the database

To get a psql CLI prompt connected to the backend database:

```bash
docker exec -ti compass-beta-db-1 psql -U compass compass
```

To blank the database, causing it to be regenerated next time you run the beta, run this while the beta isn't running:

```bash
(cd src/beta-app ; docker compose down --volumes)
```

The database's port is also exposed on the host machine, meaning you can access it using a Postgres client of your choice using `postgresql://compass:password@localhost:5432/compass`.

#### Getting into the app container

To get a bash shell in the app container:

```bash
docker exec -ti compass-beta-web-1 bash
```

### Testing

Within `src/beta-app`, run the following commands to execute and watch tests or generate coverage:

- `npm run test` - run all tests once
- `npm run test:watch` - start Vitest in watch mode
- `npm run test:coverage` - run tests with coverage reporting

Test files should be colocated with implementation using the `.test.ts` suffix (e.g., `index.test.ts` for `index.ts`).

Tests will need a database connection available (see the next section for details), but the `./test-beta.sh` script will start the dockerised beta and run the tests within it, providing its own postgresql server with fake data loaded. Run the `./test-beta.sh` script for instructions, it has a bunch of options and will do nothing but list them if run without any options!

### Node scripts

This is an explainer of all the `npm run` scripts available for the beta app.

Those that are marked as needing database connnection details in the environment expect the following variables to be set:

* `DATABASE_NAME`
* `DATABASE_USER`
* `DATABASE_HOST`
* `DATABASE_PASSWORD_FILE`

...pointing at the database name, login name, host, and the path to a file containing the password to access postgresql database.

#### Local development

- `npm run dev:css` - start the CSS watcher for development
- `npm run dev:js` - start the JS watcher (frontend) for development
- `npm run dev:ts` - start the TypeScript watcher (backend) for development
- `npm run dev:db` - start the database container for development (in detached mode)
- `npm run dev` - start the app in development mode with watch mode enabled for CSS, JS, and TypeScript changes. Needs database connection details in the environment.


### Production build

- `npm run build:css` - build the CSS for production
- `npm run build:js` - build the JS (frontend) for production
- `npm run build` - build the app for production
- `npm run start` - start the built app in production mode. Needs database connection details in the environment.


### Linting and Formatting

- `npm run type-check` - run TypeScript type checking
- `npm run lint` - run ESLint to check for code style and potential errors
- `npm run format:check` - run Prettier to format the code according to the project's style guide
- `npm run lint:fix` - run ESLint and automatically fix fixable issues
- `npm run format` - run Prettier and automatically fix fixable formatting issues


### Testing

These all require database connection details in the environment, apart from `generate:sitemap`.

- `npm run test:all` - run all tests once
- `npm run test` - run all tests once
- `npm run test:watch` - start Vitest in watch mode
- `npm run test:coverage` - run tests with coverage reporting
- `npm run test:pa11y` - run accessibility tests using Pa11y (assumes target test instance of app is running)
- `npm run test:a11y` - run accessibility tests using Pa11y (launches local test instance of app)
- `npm run generate:sitemap` - generate the sitemap for the app to be used with Pa11y
- `npm run test:e2e` - run end-to-end tests using Playwright
- `npm run test:e2e:ui` - run end-to-end tests using Playwright with a UI browser interface

### Database management

- `npm run db:migrate` - apply pending database schema changes from `src/beta-app/database/external-schema` and `src/beta-app/database/app-schema`. Needs database connection details in the environment.

### Deployment to Azure

The GitHub actions workflow in `.github/workflows/beta-deploy.yml` will, in the
compass-app github repo, trigger:

 - On every push to a pull request touching the `src/beta-app` hierarchy
 - On every push to a tag whose name starts `uat-`

In the former case, it will create a deployment in the dev environment named after the merge request, with the name of the form `<MR NUMBER>-merge`.

In the latter case, it will create a deployment in the uat environment named after the tag, eg `uat-alpha`.

The environments are created by the Terraform scripts contained in the compass-infra git repo; those scripts generate various resources and finish by printing out the IDs that need to be put into the environment-specific github action variables in the compass-app repo to enable the `beta-deploy.yml` workflow to do its work.

The variables are:

| Name | Expected Format |
|--|--|
| AZURE_CLIENT_ID | An opaque hex value with a few hyphens here and there (UUID?) |
| AZURE_CONTAINER_REGISTRY | The plain name of the ACR, not the full hostname |
| AZURE_DATABASE_HOST | The hostname of the database server, ending .postgres.database.azure.com |
| AZURE_DB_ADMIN_USER | The username for admin access to the database |
| AZURE_MANAGED_ENVIRONMENT_ID | The name of the managed app environment, eg uat-app-env |
| AZURE_MANAGED_IDENTITY_RESOURCE_ID | /subscriptions/.../resourcegroups/.../providers/Microsoft.ManagedIdentity/userAssignedIdentities/... |
| AZURE_RESOURCE_GROUP | The plain resource group name |
| AZURE_RTL_MANAGED_IDENTITY | /subscriptions/.../resourcegroups/.../providers/Microsoft.ManagedIdentity/userAssignedIdentities/... |
| AZURE_RTL_SUBSCRIPTION_ID | Hex characters with hyphens (UUID?) |

#### Database access

Getting access to the deployments in Azure is fiddly but possible.

1. Connect to your Azure virtual desktop machine.

2. Open a WSL shell prompt

3. Run `az login` to authenticate to Azure

4. Obtain an access token to connect to the DB server. The access token must be provided as the password, and it's over 2KiB big so you don't want to be copying and pasting it. The command to get it is `az account get-access-token --resource https://ossrdbms-aad.database.windows.net --query accessToken -o tsv`

5. Connect to psql, eg using the psql command line tool. The hostname depends on the environment, and can be found by consulting the `AZURE_DATABASE_HOST` github action environment variable for the environment you're connecting to. The user must be `CustomProject-RTL-cmps-Team` and the database name is the name of the deployment you're connecting to (the name of the tag for a UAT deployment, `<MR NUMBER>-merge` for a dev deployment, etc. You must set the SSL mode to "require".

A useful script for doing steps 4 and 5 together for a UAT deployment is:

```
#!/bin/sh

PGPASSWORD=`az account get-access-token --resource https://ossrdbms-aad.database.windows.net --query accessToken -o tsv`

export PGPASSWORD
export PGSSLMODE=require

psql -h $1 -U CustomProject-RTL-cmps-Team $2
```

Run it with the environment hostname as the first argument and the deployment name as the second. It sometimes randomly fails and prompts you for a postgresql password anyway - when that happens ^C it and try again, it works about 50% of the time.

Piping a .sql dump file into psql always ends in misery (lots of errors about malformed syntax that don't make much sense) so I think shell pipelines are somehow corrupted. Instead you need to run psql interactively and then run:

\i <path to SQL file>

...to make it read the .sql file and apply the queries itself.

I have found that the easiest way to prepare a test database for deploying to UAT is to set it up while running the beta app locally, and then to dump it to a file like so:

```
docker exec -i compass-beta-db-1 pg_dump --rows-per-insert=1000 --no-statistics -U compass compass \
| sed -E 's/^ALTER (.*) OWNER TO compass;$/ALTER \1 OWNER TO \"uat-alpha\";/'  \
| gzip -c > dump-20261208.sql.gz
```

Update the sed line to reference the name of the deployment you're aiming for - `uat-alpha` in this case; the script will be run as a database superuser so we need to set the ownership of everything to the appropriate user for that deployment.

The `--rows-per-insert` may not actually be necessary, it's just something I tried while debugging the errors-when-piping-from-the-shell problem. It might go a bit faster without but I've not tested it yet.

You can then transfer that file to the Azure virtual desktop machine. I've been unable to get access to Google Drive from there so was forced to upload it to an HTTPS web server protected by HTTP auth and then download it from there to the virtual desktop, using a Web browser. `gzip -d` it from the WSL shell prompt, dive into psql, and load it with `\i`. You might need to drop the `app` and `external` schemas
and the few tables in the `public` schema to clear out existing data before restoring a dump.