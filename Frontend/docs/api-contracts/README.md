# API Contracts

Contract ini didokumentasikan dari integrasi frontend di `src/Api` dan beberapa pemanggilan langsung `apiFetchJson` pada halaman module.

## Base URL

```json
{
  "development": "http://127.0.0.1:8000/api/v1",
  "production": "http://esamsatdemo-api.usadi.co.id/api/v1",
  "override_env": "VITE_API_BASE_URL"
}
```

## Header Umum

Protected endpoint memakai bearer token dari login.

```json
{
  "Accept": "application/json",
  "Content-Type": "application/json",
  "Authorization": "Bearer <access_token>"
}
```

## Directory Structure

Request contract disimpan di:

```json
{
  "path": "docs/api-contracts/requests"
}
```

Response contract disimpan di:

```json
{
  "path": "docs/api-contracts/responses"
}
```

## Error Response

Frontend membaca `message` atau `detail` untuk pesan error.

```json
{
  "message": "Validation failed",
  "detail": "Field wajib diisi",
  "errors": {
    "field_name": ["error detail"]
  }
}
```

## Response Wrapper

Module transaksi baru menggunakan envelope:

```json
{
  "status": "success",
  "message": "OK",
  "data": {}
}
```

Beberapa master-data endpoint lama masih diterima frontend dalam salah satu bentuk berikut:

```json
[
  {}
]
```

```json
{
  "data": [
    {}
  ]
}
```

```json
{
  "items": [
    {}
  ],
  "total": 1
}
```

## Daftar Dokumen

- [Requests](requests/README.md)
- [Responses](responses/README.md)
- [Integration Tracer](tracer.md)
