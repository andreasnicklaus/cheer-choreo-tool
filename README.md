<div align="center">
<img src="app/public/Icon.png/" width="200" height="200" alt="Choreo Planer Icon">

# Choreo Planer

![License](https://img.shields.io/github/license/andreasnicklaus/cheer-choreo-tool?style=for-the-badge)
![Status](https://img.shields.io/badge/Released-67ac09?style=for-the-badge&logo=checkmarx&logoColor=white&label=status)

![Server Version](https://img.shields.io/github/package-json/v/andreasnicklaus/cheer-choreo-tool?filename=server%2Fpackage.json&style=for-the-badge&label=Server%20Version)
![Website Version](https://img.shields.io/github/package-json/v/andreasnicklaus/cheer-choreo-tool?filename=app%2Fpackage.json&style=for-the-badge&label=Website%20Version)

![Website status](https://img.shields.io/website?url=https%3A%2F%2Fwww.choreo-planer.de&style=for-the-badge)
![Backend status](https://img.shields.io/website?url=https%3A%2F%2Fapi.choreo-planer.de&style=for-the-badge&label=Backend)

![Backend server build status](https://img.shields.io/github/actions/workflow/status/andreasnicklaus/cheer-choreo-tool/server.yml?style=for-the-badge&logo=docker&logoColor=white&label=Backend%20Build%20(Server))
![Frontend build status](https://img.shields.io/github/actions/workflow/status/andreasnicklaus/cheer-choreo-tool/pages.yml?style=for-the-badge&logo=githubactions&logoColor=white&label=Frontend%20Build)

![Server coverage](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fandreasnicklaus%2Fcheer-choreo-tool%2Fcoverage-data-server%2Fcoverage.json&query=%24.lines&label=Server%20Coverage&suffix=%25&style=for-the-badge)
![App coverage](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fandreasnicklaus%2Fcheer-choreo-tool%2Fcoverage-data-app%2Fcoverage.json&query=%24.lines&label=App%20Coverage&suffix=%25&style=for-the-badge)

![Last commit](https://img.shields.io/github/last-commit/andreasnicklaus/cheer-choreo-tool?style=for-the-badge&label=Last%20Major%20Update)
![Top languages](https://img.shields.io/github/languages/top/andreasnicklaus/cheer-choreo-tool?style=for-the-badge)
![Language count](https://img.shields.io/github/languages/count/andreasnicklaus/cheer-choreo-tool?style=for-the-badge)

`Planning tool for choreographies in cheerleading and dance`

</div>

## :iphone: Socials

[![](https://img.shields.io/badge/Follow%20on%20Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white)](https://www.instagram.com/choreoplaner)

[![](https://img.shields.io/badge/Follow%20on%20Facebook-1877F2?style=for-the-badge&logo=facebook&logoColor=white)](https://www.facebook.com/choreoplaner/)

[![](https://img.shields.io/badge/Visit%20www.choreo--planer.de-orange?style=for-the-badge&logo=googlechrome&logoColor=white)](https://www.choreo-planer.de)

## Features

- **Choreography Planning** – Create and manage choreos with counts, hits, lineups, and member positions on multiple mat types
- **Member Management** – Organize teams, season squads, and participants across clubs
- **Season Transitions** – Start new seasons, carry over rosters, and define custom seasons
- **File Generation** – Export countsheets as PDF, lineups as images, and videos as MP4/WebM
- **Video Export** – Generate choreo videos locally in the browser with customizable duration and format
- **Sharing & Collaboration** – Grant access to coaches and team members for real-time collaboration
- **Personalization** – Brand with club logos, team colors, and custom mat layouts
- **AI-Powered (MCP)** – Connect AI agents via the Model Context Protocol to create and manage choreos programmatically
- **Data Security** – Encrypted transfer, password-protected access, and regular backups
- **Multi-Language** – Full English and German support

## Architecture

```mermaid
graph

  subgraph Github
    subgraph pages[Github Pages]
      subgraph vue[Vue 3 + Vite UI]
        VueMatomo
        bootstrap-vue-next
        vue-i18n
        unhead
      end
    end
    githubactions(Github Actions)
  end



  subgraph On-Premise
    Router --port forwarding--> ReverseProxy
    subgraph HomeServer
      subgraph Docker
        ReverseProxy
        Matomo
        Watchtower
        Unleash
        ReverseProxy[Reverse Proxy]
        LoadBalancer[Load Balancer]
        sequelize
        db[(Postgres Database)]
        dba[(Analytics Database)]
        subgraph api[Choreo Planer API]
          sequelize
          i18n
          winston
          nodemailer
        end
      end
    end
  end

  ReverseProxy --> LoadBalancer
  ReverseProxy --> Watchtower
  ReverseProxy --> Matomo
  ReverseProxy --> Unleash

  LoadBalancer --> api

  sequelize --> db
  Matomo --> dba

  VueMatomo --IPv4/IPv6,https--> aws

  User --IPv4/IPv6,https--> aws(AWS EC2 as Reverse Proxy)
  User --IPv4/IPv6,https--> pages
  aws --IPv6,https--> Router

  BetterStack --IPv4/Ipv6--> aws
  BetterStack --IPv4/IPv6,https--> pages

  githubactions --update docker images--> dockerhub([Docker Hub])
  githubactions --update UI--> pages
  githubactions --trigger watchtower update--> aws

  Watchtower --fetch image versions--> dockerhub

  nodemailer --https---> GoogleMail(Google Mail)
  mailProxy(DNS provider) --forward emails to *@choreo-planer.de--> GoogleMail
  GoogleMail --send emails as *@choreo-planer.de--> Brevo(Brevo)
```

## :+1: Collaborators

- [Andreas Nicklaus](https://github.com/andreasnicklaus) <br/> [![](https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/andreasnicklaus/) [![](https://img.shields.io/badge/GitHub-100000?style=for-the-badge&logo=github&logoColor=white)](https://github.com/andreasnicklaus) [![](https://img.shields.io/badge/Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white)](https://www.instagram.com/andreasnicklaus)

## :scroll: License

See [LICENSE](LICENSE) for the license of this project.

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for the version history.
