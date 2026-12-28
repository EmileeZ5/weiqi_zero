# Putting the site online

The website (static files) goes on Cloudflare Pages. The server goes on one
Ubuntu 24.04 x64 machine with about 4 GB of memory. Replace `example.me` below.

## 1. The server machine

Create the machine (on Azure for Students: Ubuntu 24.04, 2 CPUs, 4 GB, sign in
with an SSH key) and allow incoming ports 22, 80 and 443. Check the monthly
price on the size you pick: the credit is used up while it runs.

Sign in to the machine and run:

```bash
git clone https://github.com/EmileeZ5/weiqi_zero.git
sudo weiqi_zero/deploy/setup.sh example.me
```

No game library is copied to the machine, and the site hides the pages that
need one. Only upload a library whose terms allow you to publish it.

## 2. The address

In your domain's DNS settings:

| Name | Points to |
| --- | --- |
| `api` | an A record with the machine's public IP address |
| the domain itself | your Cloudflare Pages site (Cloudflare shows the record) |

If the DNS is on Cloudflare, set `api` to "DNS only". Proxied, every visitor
would seem to come from Cloudflare and share one rate limit.

## 3. The website

In Cloudflare Pages, connect the repository and set:

| Setting | Value |
| --- | --- |
| Root directory | `web` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Variable `VITE_API_URL` | `https://api.example.me` |

## 4. Before telling anyone

- Play a Hard move on 9x9, 13x13 and 19x19 and time it.
- Play an online game between a phone (on mobile data) and a computer.
- Create an account, then delete it.
- Analyse a finished 19x19 game. This runs a second copy of KataGo and has not
  been tried without a graphics chip: watch the time taken and `free -h`.
- Set up a free uptime checker on `https://api.example.me/health`.

## Looking after it

```bash
journalctl -u weiqi -n 50                        # what the server said
cd weiqi_zero && git pull && sudo deploy/setup.sh example.me   # update
ls /var/lib/weiqi/backups                        # nightly copies
```

The backups are on the same machine: copy one somewhere else now and then.

To remove something abusive (`delete-user`, `clear-bio` or `delete-game`):

```bash
sudo -u weiqi WEIQI_DATABASE_URL=sqlite:////var/lib/weiqi/weiqi.db \
  /opt/weiqi/.venv/bin/python -m weiqi_zero.server.admin delete-user NAME
sudo systemctl restart weiqi
```
