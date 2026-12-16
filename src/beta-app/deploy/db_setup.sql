DO LANGUAGE plpgsql $$
BEGIN
   CREATE USER "_NAME_" WITH PASSWORD '_PASSWORD_';
   RAISE NOTICE 'Created user';
EXCEPTION
   WHEN duplicate_object THEN
     ALTER USER "_NAME_" WITH PASSWORD '_PASSWORD_';
     RAISE NOTICE 'User already existed, updating password';
END$$;

-- This just fails if the database already exists, and we ignore the error;
-- CREATE DATABASE is not allowed in a transaction so we can't use the above
-- trick to make it conditional
CREATE DATABASE "_NAME_" OWNER "_NAME_";
