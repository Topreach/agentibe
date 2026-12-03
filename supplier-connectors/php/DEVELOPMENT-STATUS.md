# PHP/Laravel connector — development checkpoint

Status: runtime foundation tested; supplier installation is not released.
Date: 2026-11-21

Implemented: private Composer package, authenticated search, exact offering lookup,
policies, approved business information and health endpoints; PDO mapping of an
approved flat product/service table; explicit publication and tenant filters;
soft-delete exclusion; exact decimal prices; media URLs; request/result limits;
Laravel controller/provider with cacheable routes; plain PHP request runner.

Validation: PHP 8.4.27 syntax checks; 10 database/authentication assertions;
Laravel framework 13.43.0 package discovery, configuration cache, route cache,
and an authenticated product search through the cached Laravel HTTP kernel.
The SQLite fixture excluded private, deleted and other-tenant products.

Not yet validated: actual HTTP hosting for plain PHP; MySQL/PostgreSQL;
Laravel 12; merchant production hosting. No public Composer publication.

Remaining before supplier release: guided schema mapping and installer;
website-scoped temporary-code pairing and dashboard page; rate limiting;
update/disconnect/uninstall with rollback and file ownership safeguards;
actual HTTP integration and full application regression; portable release.
Do not label this connector ready or offer installation commands yet.

Mapping requires explicit approval of public catalogue fields. A framework
cannot discover arbitrary business data safely from environment keys alone.
Buyer payments remain on supplier websites; no live billing is enabled.

Sources:
- https://laravel.com/framework/docs/13.x/packages
- https://getcomposer.org/doc/01-basic-usage.md
