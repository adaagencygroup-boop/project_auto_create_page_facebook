# FB Page Automator - Huong dan cai dat va chay cho tester

Tai lieu nay danh cho Ubuntu/Codespaces. Thuc hien tu dau trong mot terminal moi.

## 1. Yeu cau moi truong

- Python 3.12.x
- Node.js >= 20.9.0
- npm
- Ket noi Internet de tai dependencies

Kiem tra:

```bash
python3.12 --version
node --version
npm --version
```

Neu chua co Python 3.12 va module tao virtualenv:

```bash
sudo apt update
sudo apt install -y python3.12 python3.12-venv
```

Neu Node nho hon `20.9.0`, can nang cap Node truoc khi tiep tuc.

## 2. Tao Python virtualenv

```bash
cd /workspaces/project_auto_create_page_facebook

rm -rf vps-license-server/venv local-engine/venv

python3.12 -m venv vps-license-server/venv
python3.12 -m venv local-engine/venv
```

Khong dung Python 3.14 cho project nay. Mot so dependency hien tai, dac biet `pydantic-core` va `pyinstaller==6.11.0`, chua tuong thich day du voi Python 3.14.

## 3. Cai Python dependencies

Cai cho VPS License Server:

```bash
cd /workspaces/project_auto_create_page_facebook/vps-license-server
./venv/bin/python -m pip install --upgrade pip
./venv/bin/python -m pip install -r requirements.txt
```

Cai cho Local Engine:

```bash
cd /workspaces/project_auto_create_page_facebook/local-engine
./venv/bin/python -m pip install --upgrade pip
./venv/bin/python -m pip install -r requirements.txt
```

Moi lenh `pip install` phai ket thuc khong co dong `ERROR`.

## 4. Cai npm dependencies

Web Admin:

```bash
cd /workspaces/project_auto_create_page_facebook/vps-license-server/web-admin
npm ci
```

Desktop UI:

```bash
cd /workspaces/project_auto_create_page_facebook/desktop-client-app/src-ui
npm ci
```

Phai chay `npm ci` trong tung thu muc co `package-lock.json`, khong chay o thu muc goc.

## 5. Kiem tra truoc khi chay

```bash
cd /workspaces/project_auto_create_page_facebook

vps-license-server/venv/bin/python --version
local-engine/venv/bin/python --version

vps-license-server/venv/bin/python -c "import uvicorn, fastapi; print('VPS dependencies OK')"
local-engine/venv/bin/python -c "import uvicorn, fastapi, selenium; print('Engine dependencies OK')"

test -d vps-license-server/web-admin/node_modules && echo "Web Admin dependencies OK"
test -d desktop-client-app/src-ui/node_modules && echo "Desktop UI dependencies OK"
```

Ket qua mong doi:

```text
Python 3.12.x
Python 3.12.x
VPS dependencies OK
Engine dependencies OK
Web Admin dependencies OK
Desktop UI dependencies OK
```

## 6. Khoi dong toan bo project

Tu thu muc goc:

```bash
cd /workspaces/project_auto_create_page_facebook
python3 start_all.py
```

Giu terminal nay mo trong luc test.

## 7. Xac nhan 4 service dang chay

Mo mot terminal khac va chay:

```bash
cd /workspaces/project_auto_create_page_facebook

curl -sS -o /dev/null -w 'VPS 8000: %{http_code}\n' http://127.0.0.1:8000/docs
curl -sS -o /dev/null -w 'Engine 28129: %{http_code}\n' http://127.0.0.1:28129/docs
curl -sS -o /dev/null -w 'Admin 3000: %{http_code}\n' http://127.0.0.1:3000
curl -sS -o /dev/null -w 'UI 3001: %{http_code}\n' http://127.0.0.1:3001
```

Ket qua dung la ca 4 dong deu co ma `200`:

```text
VPS 8000: 200
Engine 28129: 200
Admin 3000: 200
UI 3001: 200
```

## 8. Dia chi truy cap de test

- VPS API Swagger: `http://127.0.0.1:8000/docs`
- Local Engine Swagger: `http://127.0.0.1:28129/docs`
- Web Admin: `http://127.0.0.1:3000`
- Desktop UI: `http://127.0.0.1:3001`

Trong Codespaces, neu truy cap tu may local, mo tab **Ports** trong VS Code va forward cac port `3000`, `3001`, `8000`, `28129`. Tester dung URL public do Codespaces cung cap thay cho `127.0.0.1`.

## 9. Loi thuong gap

### `No module named uvicorn`

Venv chua duoc cai dependencies hoac duoc tao bang Python sai version. Kiem tra:

```bash
vps-license-server/venv/bin/python --version
local-engine/venv/bin/python --version
```

Neu khong phai Python 3.12, quay lai buoc 2. Neu dung Python 3.12, chay lai buoc 3.

### `EADDRINUSE ... port 3000/3001`

Da co service cu dang chay. Kiem tra:

```bash
ss -ltnp '( sport = :3000 or sport = :3001 or sport = :8000 or sport = :28129 )'
```

Dung cac terminal service cu bang `Ctrl+C`, sau do chi chay lai `python3 start_all.py` mot lan.

### `Failed to start server` nhung launcher van in URL

Dong `start_all.py` khong co nghia la ca 4 service deu thanh cong. Luon chay buoc 7 va chi bat dau test khi ca 4 endpoint tra ve `200`.

### Can dung project

Dung `Ctrl+C` trong terminal cua tung service. Neu can kiem tra con process nao, chay lai lenh `ss` o tren.
