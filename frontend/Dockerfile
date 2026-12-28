# production image; dev serves the live folder instead, see docker-compose.dev.yml
FROM nginx:alpine
# gives the config template NGINX_LOCAL_RESOLVERS, the DNS servers of the container
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY . /usr/share/nginx/html
# filled with the env vars on start; moved, so that it is not served
RUN mkdir -p /etc/nginx/templates \
    && mv /usr/share/nginx/html/nginx.prod.conf /etc/nginx/templates/default.conf.template
EXPOSE 80
